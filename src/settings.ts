import { App, PluginSettingTab, Setting } from "obsidian";
import type SessionWordTargetPlugin from "./main";

export interface SessionWordTargetSettings {
	defaultTarget: number;
	gapMinutes: number;
	rememberLastTarget: boolean;
	lastTarget: number | null;
	showInStatusBar: boolean;
	notifyWhenMet: boolean;
}

export const DEFAULT_SETTINGS: SessionWordTargetSettings = {
	defaultTarget: 500,
	gapMinutes: 30,
	rememberLastTarget: true,
	lastTarget: null,
	showInStatusBar: true,
	notifyWhenMet: true,
};

export class SessionWordTargetSettingTab extends PluginSettingTab {
	plugin: SessionWordTargetPlugin;

	constructor(app: App, plugin: SessionWordTargetPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl).setName("Session").setHeading();

		new Setting(containerEl)
			.setName("Default target")
			.setDesc("Words to aim for when you start a session.")
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "1";
				text
					.setPlaceholder(String(DEFAULT_SETTINGS.defaultTarget))
					.setValue(String(this.plugin.settings.defaultTarget))
					.onChange(async (value) => {
						const n = parseInt(value, 10);
						if (Number.isFinite(n) && n > 0) {
							this.plugin.settings.defaultTarget = n;
							await this.plugin.saveSettings();
						}
					});
			});

		new Setting(containerEl)
			.setName("Ask after a gap of")
			.setDesc("Minutes without typing before asking whether to continue the session or start fresh.")
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "1";
				text
					.setPlaceholder(String(DEFAULT_SETTINGS.gapMinutes))
					.setValue(String(this.plugin.settings.gapMinutes))
					.onChange(async (value) => {
						const n = parseInt(value, 10);
						if (Number.isFinite(n) && n > 0) {
							this.plugin.settings.gapMinutes = n;
							await this.plugin.saveSettings();
						}
					});
			});

		new Setting(containerEl)
			.setName("Remember last target")
			.setDesc("Pre-fill the start dialog with the target you used last time instead of the default.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.rememberLastTarget).onChange(async (value) => {
					this.plugin.settings.rememberLastTarget = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl).setName("Display").setHeading();

		new Setting(containerEl)
			.setName("Show in status bar")
			.setDesc("Show session progress in the bottom-right status bar.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showInStatusBar).onChange(async (value) => {
					this.plugin.settings.showInStatusBar = value;
					await this.plugin.saveSettings();
					this.plugin.refreshStatusBar();
				})
			);

		new Setting(containerEl)
			.setName("Notify when target met")
			.setDesc("Show a notice the moment you reach your target.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.notifyWhenMet).onChange(async (value) => {
					this.plugin.settings.notifyWhenMet = value;
					await this.plugin.saveSettings();
				})
			);
	}
}
