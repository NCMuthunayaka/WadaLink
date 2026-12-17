# Rendering the AI audit report

Run `python render_ai_report.py` from the repository root, or pass the absolute
path to the script from another directory. Python's standard library is sufficient;
no packages need to be installed.

The script reads `audit_repo/ai_feat_status_2026-11-19.md` and overwrites the
adjacent `.html` file using UTF-8. Open that HTML file in a browser to view or print
the report. The checked-in PDF is a separate artifact and is not regenerated.

The source is a historical audit dated November 19, 2026. Regenerating its HTML
changes presentation only; it does not reassess current AI implementation status.

Supported formatting includes headings (levels 1–3), bold text, inline code,
flat numbered and bulleted lists, pipe tables, and fenced code blocks. HTML from
the source is escaped. This is a small report renderer, not a full Markdown
implementation: nested lists, links, images, and escaped pipes are not supported.

After changing the renderer, run `python -m py_compile render_ai_report.py`,
regenerate the report, and inspect code blocks, lists, and table headers. Commit
the regenerated HTML with presentation changes so the browser preview stays current.
