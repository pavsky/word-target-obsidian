import { App, Modal, Setting } from "obsidian";

export class TargetModal extends Modal {
	private value: string;

	constructor(
		app: App,
		private readonly initial: number,
		private readonly confirmLabel: string,
		private readonly onSubmit: (target: number) => void
	) {
		super(app);
		this.value = String(initial);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText("How many words this session?");

		const input = contentEl.createEl("input", {
			type: "number",
			cls: "swt-modal-input",
			attr: { min: "1", step: "50" },
		});
		input.value = this.value;
		input.addEventListener("input", () => (this.value = input.value));
		input.addEventListener("keydown", (evt) => {
			if (evt.key === "Enter") {
				evt.preventDefault();
				this.submit();
			}
		});

		const buttons = contentEl.createDiv({ cls: "swt-modal-buttons" });
		const cancel = buttons.createEl("button", { text: "Cancel" });
		cancel.addEventListener("click", () => this.close());
		const confirm = buttons.createEl("button", { text: this.confirmLabel, cls: "mod-cta" });
		confirm.addEventListener("click", () => this.submit());

		window.setTimeout(() => {
			input.focus();
			input.select();
		}, 0);
	}

	private submit(): void {
		const n = parseInt(this.value, 10);
		if (!Number.isFinite(n) || n <= 0) return;
		this.close();
		this.onSubmit(n);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

export class GapModal extends Modal {
	private chosen = false;

	constructor(
		app: App,
		private readonly summary: string,
		private readonly onContinue: () => void,
		private readonly onFresh: () => void
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		this.titleEl.setText("Continue session or start fresh?");
		contentEl.createEl("p", { text: `You've been away for a while. So far this session: ${this.summary}.` });

		new Setting(contentEl)
			.addButton((btn) =>
				btn.setButtonText("Start fresh").onClick(() => {
					this.chosen = true;
					this.close();
					this.onFresh();
				})
			)
			.addButton((btn) =>
				btn
					.setButtonText("Continue session")
					.setCta()
					.onClick(() => {
						this.chosen = true;
						this.close();
						this.onContinue();
					})
			);
	}

	onClose(): void {
		this.contentEl.empty();
		// Dismissing with Esc or clicking outside keeps the session going.
		if (!this.chosen) this.onContinue();
	}
}
