APAI Inspect v17.5 - Watson Ready Lifecycle Fix

Changes:
- Ask Watson opens immediately even if the remote/full intelligence module is still initializing.
- Removed the blocking "still loading" browser alert.
- Added a local-ready Watson fallback panel with Reconnect Intelligence and Open Settings controls.
- Automatically uses the full APAI Intelligence panel whenever APAIAgent is ready.
- Inspection functionality remains available when the AI backend is offline.
- Service-worker cache bumped to v17.5 so the corrected client is refreshed.

Deployment:
Upload the contents of inspect-app/ into the repository inspect-app folder. server.mjs and package.json are backend files and should not be placed in the public inspect-app folder.
