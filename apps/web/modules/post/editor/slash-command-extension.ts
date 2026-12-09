import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import Suggestion from "@tiptap/suggestion";
import {
  buildAiSlashItems,
  buildSlashCommandItems,
  filterSlashItems,
  type OpenForInsert,
  type SlashCommandItem,
} from "./slash-command-items";
import { SlashCommandMenu, type SlashCommandMenuHandle } from "./slash-command-menu";

export const slashCommandPluginKey = new PluginKey("slashCommands");

export type SlashCommandsOptions = {
  getOpenForInsert: () => OpenForInsert;
  getContentAi?: () => void;
};

export const SlashCommands = Extension.create<SlashCommandsOptions>({
  name: "slashCommands",

  addOptions() {
    return {
      getOpenForInsert: () => () => {
        /* configured in PostEditor */
      },
      getContentAi: undefined,
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const options = this.options;
    const getOpenForInsert = () => options.getOpenForInsert;

    return [
      Suggestion<SlashCommandItem>({
        editor,
        pluginKey: slashCommandPluginKey,
        char: "/",
        allowSpaces: false,
        allowedPrefixes: [" ", "\n"],
        allow: ({ state, range }) => {
          const $from = state.doc.resolve(range.from);
          const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
          return before === "" || /\s$/.test(before);
        },
        command: ({ editor: ed, range, props }) => {
          props.run({ editor: ed, range });
        },
        items: ({ query, editor }) => {
          const anchor = editor.state.selection.anchor;
          const doc = editor.state.doc;
          const from = Math.max(0, anchor - 2);
          const two = doc.textBetween(from, anchor, "");
          if (two === "//") {
            return buildAiSlashItems(options.getContentAi);
          }
          const all = buildSlashCommandItems(getOpenForInsert());
          return filterSlashItems(all, query ?? "");
        },
        render: () => {
          let component: ReactRenderer | null = null;

          return {
            onStart: (props) => {
              const renderer = new ReactRenderer(SlashCommandMenu, {
                editor: props.editor,
                props,
                as: "div",
                className: "slash-command-root rounded-md bg-white shadow-lg dark:bg-zinc-950",
              });
              component = renderer;
              document.body.appendChild(renderer.element);
            },
            onUpdate(props) {
              component?.updateProps(props);
            },
            onExit() {
              component?.destroy();
              component = null;
            },
            onKeyDown(props) {
              const menuRef = component?.ref as SlashCommandMenuHandle | null;
              return menuRef?.onKeyDown(props) ?? false;
            },
          };
        },
      }),
    ];
  },
});
