import { useEffect, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { autocompletion } from "@codemirror/autocomplete";

export type MoveEditorPaneProps = {
  doc: string;
  fileKey: string;
  onDocChange: (value: string) => void;
};

export default function MoveEditorPane({ doc, fileKey, onDocChange }: MoveEditorPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) {
      return;
    }

    if (viewRef.current) {
      viewRef.current.destroy();
    }

    const view = new EditorView({
      doc,
      extensions: [
        basicSetup,
        autocompletion({
          override: [],
          activateOnTyping: true,
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onDocChange(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          "&": {
            height: "100%",
            maxHeight: "100%",
            fontSize: "14px",
            backgroundColor: "transparent",
            overflow: "auto",
          },
          ".cm-scroller": {
            overflow: "auto",
            maxHeight: "100%",
          },
          ".cm-content": {
            fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
            caretColor: "#d0d0d0",
          },
          ".cm-cursor": {
            borderLeftColor: "#d0d0d0",
          },
          ".cm-selectionBackground, ::selection": {
            backgroundColor: "rgba(255, 255, 255, 0.15) !important",
          },
          ".cm-gutters": {
            backgroundColor: "rgba(25, 28, 38, 0.95)",
            color: "#6a6a6a",
            border: "none",
          },
          ".cm-activeLineGutter": {
            backgroundColor: "rgba(255, 255, 255, 0.05)",
            color: "#a0a0a0",
          },
          ".cm-activeLine": {
            backgroundColor: "rgba(255, 255, 255, 0.03)",
          },
        }),
      ],
      parent,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
    };
  }, [fileKey, onDocChange, refreshKey]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) {
      return;
    }

    const currentText = view.state.doc.toString();
    if (currentText === doc) {
      return;
    }

    view.dispatch({
      changes: { from: 0, to: currentText.length, insert: doc },
    });
  }, [doc]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }

    const observer = new ResizeObserver(() => {
      const view = viewRef.current;
      if (view) {
        try {
          (view as unknown as { requestMeasure?: () => void }).requestMeasure?.();
        } catch (error) {
          // fallback: force a reinitialisation when requestMeasure is unavailable
          setRefreshKey((key) => key + 1);
        }
      } else {
        setRefreshKey((key) => key + 1);
      }
    });

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return <div className="ide-editor" ref={containerRef} />;
}
