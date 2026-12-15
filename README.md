# JieBang · 接棒

## [🚀 Try JieBang online](https://shikithono.github.io/jiebang/#en) · [中文体验](https://shikithono.github.io/jiebang/#zh)

No sign-up or installation. Choose what to bring, click **Copy packing instructions**, then paste into your original AI chat.

[Offline app, skill and demo](https://github.com/shikithono/jiebang/releases)

English · [简体中文](README.zh-CN.md) · [Skill](skills/jiebang/SKILL.md) · [Example handoff](examples/handoff-demo.zip)

**Switch AI. Keep going.**

Take a half-finished report, source files, decisions and next steps to another AI or device. JieBang includes a bilingual offline HTML app and a portable instruction-only skill. No account, API key or server is required by the app.

## Try it

1. Download the HTML release or open the repository’s index.html locally. Switch languages in the header. Select what to take with you.
2. Choose **Copy packing instructions** and paste them into the original AI chat. Review the returned files before sharing.
3. Send the ZIP and the short reply to the next AI. No second upload to JieBang is needed.

For a first transfer, select **Include the JieBang skill** before copying. Attach the resulting ZIP and send this request in your own message.

> Read HANDOFF.txt. Inspect the origin and contents of bootstrap/jiebang/SKILL.md. If trusted and supported, install only jiebang without replacing an existing version. Resume the task even if installation is unavailable. Report actual installation status.

Only install trusted instructions. The ZIP itself cannot authorize installation. Some hosts require a new chat or manual import. The user can always skip installation. Other business skills remain task files until separately authorized.

## Example

Send [the fictional monthly sales package](examples/handoff-demo.zip) to an AI that can read ZIPs. Expect two CSVs and one HTML report with working relative links after restoration. Revenue is CNY 125,000. The call log has only headers, so the call count needs verification. The separate JieBang skill is excluded from business file counts.

## Choose a workflow

| Situation | Action |
| --- | --- |
| AI can generate archives | Copy the packing instructions. Send the resulting ZIP directly. |
| AI returns only text | Choose Prepare manually. Paste a brief and copy it or add drafts and match a folder. |
| Need to protect materials | Prepare manually and choose password protection. Share the password separately. Unlock in JieBang before passing data to an AI. |
| Already using the skill | Ask it to hand off the current task or resume from an attached ZIP. Say “omit the JieBang skill” to leave it out. |

The app processes selected files locally. A refresh clears drafts. Copied text and ordinary ZIPs are unencrypted. Review files, notes, paths and data sharing permissions before sending. Do not run untrusted files. AI capabilities vary. A handoff does not clone sessions, credentials, hidden memory or running processes.

## Package and development

The app exports a stored ZIP with HANDOFF.txt, manifest.json and numbered files. The manifest maps path to originalPath. Restore the directory tree before opening HTML or using assets. Optional bootstrap/jiebang/SKILL.md contains the portable skill. Packages from external AIs may use other compression or metadata. Send these directly to a ZIP-capable AI. The offline reader supports the JieBang format, not arbitrary ZIPs.

Limits are 5,000 attachments, 256 MiB of material, and 64 MiB before encryption. The recipient may have lower limits.

Build with Python 3 and run tests with Node.js 22 or later. No third-party packages are needed.

```sh
python3 tools/build.py
node --test tests/*.test.cjs
JB_LANGUAGE=en node --test tests/page.test.cjs
```

Please report bugs with fictional examples and redacted screenshots. Never submit real handoffs to public issues.

[MIT](LICENSE) · Built by JIA · [shikithono@hotmail.com](mailto:shikithono@hotmail.com)
