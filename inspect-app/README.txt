APAI INSPECT v17 - COMPLETE REBUILT PACKAGE

This rebuild includes the exact GitHub master as inspect-app/index.html.

APAI INSPECT v17 - APP-WIDE INTELLIGENCE + SAFE AUTOFILL

This package upgrades the existing APAI Inspect field app without replacing its inspection database or workflow.

NEW
- Persistent Ask <call sign> assistant on every screen
- Custom agent call sign; default Watson
- Wake phrase when browser support allows: Hey <call sign>
- Hold-to-talk / one-shot voice fallback
- Whole-project context: areas, checklist status, findings, photos and current screen
- App usage help and quality-control questions
- Safe proposed field filling with inspector review before values are applied
- Offline question queue
- Existing automatic photo analysis, suggestion review, memory and offline photo queue preserved
- Server endpoint /api/agent plus /api/analyze-photo

IMPORTANT
- Long-running background wake listening is not guaranteed by mobile browsers. The Ask button and Talk button remain available.
- API key must be server-side as OPENAI_API_KEY.
- APAI Intelligence never finalizes findings, classifications, scopes, estimates or destructive actions without inspector approval.
- Reliable estimating still requires an authorized current pricing source and verified quantities.

DEPLOY
1. Keep the current verified APAI Inspect index.html in inspect-app/.
2. Replace inspect-app/ai-module.js with this package version.
3. Replace inspect-app/sw.js and manifest.webmanifest with this package version.
4. Copy the three icon files if needed.
5. Deploy server.mjs and package.json to the server runtime.
6. Set OPENAI_API_KEY on the server.
7. Start with npm start.
8. Confirm /api/health returns configured:true.

The current index.html must already load ai-module.js. No public APAI Front Office file is included.
