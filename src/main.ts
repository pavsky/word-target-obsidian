import {
	Editor,
	MarkdownFileInfo,
	MarkdownView,
	Menu,
	Notice,
	Plugin,
	TAbstractFile,
	TFile,
} from "obsidian";
import { countWords } from "./wordCount";
import { GapModal, TargetModal } from "./modals";
import { DEFAULT_SETTINGS, SessionWordTargetSettings, SessionWordTargetSettingTab } from "./settings";

interface Session {
	target: number;
	/** Word count of each note when the session first saw it. */
	baseline: Map<string, number>;
	/** Latest word count of each note touched during the session. */
	current: Map<string, number>;
	metNotified: boolean;
	lastActivity: number;
}

const COUNT_DEBOUNCE_MS = 250;

export default class SessionWordTargetPlugin extends Plugin {
	settings: SessionWordTargetSettings;

	// Session lives in memory only, so it ends when Obsidian closes.
	private session: Session | null = null;
	private statusBarEl: HTMLElement | null = null;
	private gapPromptOpen = false;
	private pending = new Map<string, { editor: Editor; timer: number }>();

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new SessionWordTargetSettingTab(this.app, this));

		this.statusBarEl = this.addStatusBarItem();
		this.statusBarEl.addClass("swt-status");
		this.statusBarEl.setAttr("aria-label", "Session word target");
		this.registerDomEvent(this.statusBarEl, "click", (evt) => this.showStatusMenu(evt));
		this.refreshStatusBar();

		this.addCommand({
			id: "start-session",
			name: "Start session word target",
			callback: () => this.openStartModal(),
		});
		this.addCommand({
			id: "change-target",
			name: "Change session word target",
			checkCallback: (checking) => {
				if (!this.session) return false;
				if (!checking) this.openChangeModal();
				return true;
			},
		});
		this.addCommand({
			id: "end-session",
			name: "End session word target",
			checkCallback: (checking) => {
				if (!this.session) return false;
				if (!checking) this.endSession();
				return true;
			},
		});

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu) => this.buildEditorMenu(menu))
		);
		this.registerEvent(
			this.app.workspace.on("editor-change", (editor, info) => this.onEditorChange(editor, info))
		);
		this.registerEvent(this.app.workspace.on("file-open", (file) => this.captureBaseline(file)));
		this.registerEvent(this.app.vault.on("rename", (file, oldPath) => this.onRename(file, oldPath)));
		this.registerDomEvent(window, "focus", () => this.checkGap());
	}

	onunload(): void {
		for (const { timer } of this.pending.values()) window.clearTimeout(timer);
		this.pending.clear();
		this.session = null;
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	// ---------- Session lifecycle ----------

	private initialTarget(): number {
		if (this.settings.rememberLastTarget && this.settings.lastTarget) return this.settings.lastTarget;
		return this.settings.defaultTarget;
	}

	openStartModal(): void {
		new TargetModal(this.app, this.initialTarget(), "Start", (target) => this.startSession(target)).open();
	}

	openChangeModal(): void {
		if (!this.session) return;
		new TargetModal(this.app, this.session.target, "Change", (target) => this.changeTarget(target)).open();
	}

	private startSession(target: number): void {
		this.session = {
			target,
			baseline: new Map(),
			current: new Map(),
			metNotified: false,
			lastActivity: Date.now(),
		};
		this.snapshotOpenEditors();
		void this.rememberTarget(target);
		this.refreshStatusBar();
	}

	private changeTarget(target: number): void {
		if (!this.session) return;
		this.session.target = target;
		// Allow the "target met" notice again if the new target is still ahead.
		this.session.metNotified = this.wordsAdded() >= target;
		void this.rememberTarget(target);
		this.refreshStatusBar();
	}

	endSession(): void {
		this.session = null;
		this.refreshStatusBar();
	}

	/** Treat everything written so far as pre-existing and count from zero again. */
	private restartSession(): void {
		if (!this.session) return;
		const s = this.session;
		for (const [path, count] of s.current) s.baseline.set(path, count);
		s.metNotified = false;
		s.lastActivity = Date.now();
		this.refreshStatusBar();
	}

	private async rememberTarget(target: number): Promise<void> {
		this.settings.lastTarget = target;
		await this.saveSettings();
	}

	// ---------- Counting ----------

	/** Net words added: per note, words now minus words when first seen (never below zero). */
	wordsAdded(): number {
		if (!this.session) return 0;
		let total = 0;
		for (const [path, now] of this.session.current) {
			const base = this.session.baseline.get(path) ?? now;
			total += Math.max(0, now - base);
		}
		return total;
	}

	private snapshotOpenEditors(): void {
		if (!this.session) return;
		for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
			const view = leaf.view;
			if (!(view instanceof MarkdownView) || !view.file) continue;
			const path = view.file.path;
			if (this.session.baseline.has(path)) continue;
			const count = countWords(view.editor.getValue());
			this.session.baseline.set(path, count);
			this.session.current.set(path, count);
		}
	}

	private async captureBaseline(file: TFile | null): Promise<void> {
		if (!this.session || !file || file.extension !== "md") return;
		if (this.session.baseline.has(file.path)) return;
		const session = this.session;
		const text = await this.app.vault.cachedRead(file);
		// Session may have ended, or the note been edited, while we were reading.
		if (this.session !== session || session.baseline.has(file.path)) return;
		const count = countWords(text);
		session.baseline.set(file.path, count);
		session.current.set(file.path, count);
	}

	private onEditorChange(editor: Editor, info: MarkdownView | MarkdownFileInfo): void {
		if (!this.session) return;
		const file = info.file;
		if (!file) return;

		this.checkGap();
		this.session.lastActivity = Date.now();

		const existing = this.pending.get(file.path);
		if (existing) window.clearTimeout(existing.timer);
		const timer = window.setTimeout(() => {
			this.pending.delete(file.path);
			this.recount(file.path, editor);
		}, COUNT_DEBOUNCE_MS);
		this.pending.set(file.path, { editor, timer });
	}

	private recount(path: string, editor: Editor): void {
		const s = this.session;
		if (!s) return;
		const count = countWords(editor.getValue());
		if (!s.baseline.has(path)) s.baseline.set(path, count);
		s.current.set(path, count);

		if (!s.metNotified && this.wordsAdded() >= s.target) {
			s.metNotified = true;
			if (this.settings.notifyWhenMet) new Notice(`🎉 Target met: ${s.target} words!`);
		}
		this.refreshStatusBar();
	}

	private onRename(file: TAbstractFile, oldPath: string): void {
		const s = this.session;
		if (!s) return;
		for (const map of [s.baseline, s.current]) {
			const v = map.get(oldPath);
			if (v === undefined) continue;
			map.delete(oldPath);
			map.set(file.path, v);
		}
	}

	// ---------- Gap prompt ----------

	private checkGap(): void {
		const s = this.session;
		if (!s || this.gapPromptOpen) return;
		const gapMs = this.settings.gapMinutes * 60_000;
		if (Date.now() - s.lastActivity < gapMs) return;

		this.gapPromptOpen = true;
		new GapModal(
			this.app,
			this.progressText(),
			() => {
				this.gapPromptOpen = false;
				if (this.session) this.session.lastActivity = Date.now();
			},
			() => {
				this.gapPromptOpen = false;
				this.restartSession();
			}
		).open();
	}

	// ---------- UI ----------

	private progressText(): string {
		if (!this.session) return "";
		return `${this.wordsAdded()} / ${this.session.target} words`;
	}

	private buildEditorMenu(menu: Menu): void {
		if (!this.session) {
			menu.addItem((item) =>
				item
					.setTitle("Session Word Target")
					.setIcon("plus")
					.onClick(() => this.openStartModal())
			);
			return;
		}

		const met = this.wordsAdded() >= this.session.target;
		menu.addItem((item) =>
			item
				.setTitle(this.progressText())
				.setIcon(met ? "check-circle" : "target")
				.setDisabled(true)
		);
		menu.addItem((item) =>
			item
				.setTitle("Change target…")
				.setIcon("pencil")
				.onClick(() => this.openChangeModal())
		);
		menu.addItem((item) =>
			item
				.setTitle("End word target")
				.setIcon("square")
				.onClick(() => this.endSession())
		);
	}

	private showStatusMenu(evt: MouseEvent): void {
		if (!this.session) return;
		const menu = new Menu();
		menu.addItem((item) =>
			item
				.setTitle("Change target…")
				.setIcon("pencil")
				.onClick(() => this.openChangeModal())
		);
		menu.addItem((item) =>
			item
				.setTitle("End word target")
				.setIcon("square")
				.onClick(() => this.endSession())
		);
		menu.showAtMouseEvent(evt);
	}

	refreshStatusBar(): void {
		const el = this.statusBarEl;
		if (!el) return;
		if (!this.session || !this.settings.showInStatusBar) {
			el.empty();
			el.hide();
			return;
		}
		const added = this.wordsAdded();
		const met = added >= this.session.target;
		el.setText(`${met ? "✓" : "🎯"} ${added} / ${this.session.target}`);
		el.toggleClass("swt-met", met);
		el.show();
	}
}
