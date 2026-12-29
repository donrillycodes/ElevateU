# How ElevateU turns a match into a conversation

A mentee can discover a mentor before the mentor agrees to talk. Those are two different permissions. Start with that distinction and the rest of the design follows.

## Run the app on this Mac

Use the working copy on `feature/mentorship-chat`. Run `nvm use 22.11.0` in that folder. The app uses Expo SDK 53, so use a compatible Expo Go on the simulator.

| Goal | Command | What to expect |
| --- | --- | --- |
| Explore without touching real data | `npm run demo:ios` | Starts the Auth and Firestore emulators and opens the iOS simulator. Use fictional accounts. Data is temporary. |
| Connect to the live project after publishing rules | `npm run live -- --ios` | Uses the existing project settings in the ignored local environment file. Sign in with a real account. |
| Run the Android version against the live project | `npm run live -- --android` | Uses the same Firebase project as iOS. |

### Why the iOS launch command matters

Xcode 27 moved the simulator window into Device Hub. Expo SDK 53 still asks macOS for an app named Simulator. Use the npm commands above, including `npm start` for the interactive menu. Direct `npx expo start --ios` skips the adapter. If prompted, let Expo install the SDK 53 version of Expo Go on the selected virtual phone.

On a Mac with Device Hub, `scripts/start-expo.cjs` adapts the SDK 53 CLI's application check and window activation only for the running process. Expo still boots the device, installs the correct Expo Go version and passes it Metro's URL. No files in Xcode or node_modules change. If no iPhone is available, check `xcrun simctl list devices available` and choose an iPhone in Xcode → Open Developer Tool → Device Hub. Remove the adapter and its CLI-specific tests when migrating to an Expo CLI with native Device Hub support.

Stop the current server before switching targets. Plain `npm start` expects local emulators. Launching the app does not publish Firebase rules. On another Mac, supply `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` in `.env.local`. Expo embeds these client settings in the app. Never put service account credentials or AI provider secrets there.

If the mentor list is empty, sign in as a mentor and save the profile to create a directory listing. Existing mentors should review the fields that other members will see first. A new mentor gets a listing during signup. The prototype uses fictional people and does not populate the database.

### Review the design

Open the [mentee search](https://www.figma.com/design/jslnrESl3t4yQNgOJSGV9i/ElevateU?node-id=2004-42), [mentor decision](https://www.figma.com/design/jslnrESl3t4yQNgOJSGV9i/ElevateU?node-id=2004-90) or [conversation list](https://www.figma.com/design/jslnrESl3t4yQNgOJSGV9i/ElevateU?node-id=2004-114) in Figma and press Present. These are separate examples. The prototype does not store decisions or exchange messages. Compare the Alia Khan request in each example with the pair record below.

## 1. Predict what will happen

In the new project folder, run this offline example with Node 22.11 or later.

```sh
npm run lesson
npm run lesson -- "I want to learn Figma"
npm test
```

The example uses fictional mentors and the same decision and message builders as the app. It simulates the database in memory. Before looking at the output, predict what the app should do if Ben sends two messages at once and Ada opens the chat as the second arrives.

## 2. Follow a single pair

Ben is a mentee. Ada is a mentor. For this example their user IDs are `ben` and `ada`. In the app Firebase Authentication supplies the actual IDs.

| Path | What belongs there | Who should read it |
| --- | --- | --- |
| `users/ada` | Account information including contact details | Ada |
| `mentorDirectoryV2/ada` | Name, title, field, skills, bio and avatar URL | Signed-in members |
| `mentorshipsV2/ben:ada` | Request, decision, names at request time, preview and unread counts | Ben and Ada |
| `mentorshipsV2/ben:ada/messages/{id}` | Sender ID, text and server timestamp | Ben and Ada after acceptance |

The directory is a separate document. Hiding an email in a React component would still leave that email in the data downloaded to the phone. The profile write updates both documents together, and the directory only receives selected fields.

The request ID is the room ID. Each role has a fixed place in that ID. The directory card, profile screen, mentor inbox and Chats tab all lead to the same record. A repeated tap targets the existing record, and the rules reject a second creation. Only the invited mentor can move a pending request to accepted or declined. A repeat of the same decision returns the existing result. An accepted room starts empty. Nobody sends a greeting on your behalf.

For now a decline closes that pair permanently. A future request-again feature should define consent, a waiting period and how to stop repeated requests. The app treats mentor as a self-selected role, not a verified professional credential.

## 3. Watch a send from the button to the database

1. In `src/views/shared/ChatRoomScreen.js`, find `send`. The screen guards against double taps and holds the draft while saving.
2. In `src/services/mentorshipService.js`, find `sendMessage`. It gets the signed-in UID and allocates a message ID once, before the batch commits.
3. In `src/lib/transactions.js`, read `sendIn`. A write batch prepares a message plus its parent update. A failure leaves both unchanged.
4. In `src/lib/mentorship.js`, find `sendFields`. One timestamp and one trimmed string supply the message and preview. Only the recipient's unread counter increases.
5. In `firestore.rules`, compare `validPreview` with `matchesPreview`. Each checks the other document after the proposed write. The database can reject an incomplete or inconsistent send, even when a different client submits it.
6. The room listens for messages newest first. An inverted list puts the newest at the bottom. The first window holds 40 messages. Loading older messages expands that window, which costs more reads than cursor pagination but avoids a gap as new messages arrive.

### When do we need a transaction?

Imagine two sends reading zero unread messages. If each writes one, the final count would be one. Each send asks the server to add one to the current value in the same batch as its message. The final count is two. The offline model mimics that result by retrying against the latest count. Decisions and read receipts still need transactions because they depend on what was already there. A transaction callback can run more than once. Put actions such as navigation and notifications outside it.

A receipt clears only the viewer's counter when the current latest message is visible in a focused, active chat. A stale receipt leaves the count untouched until the latest message is visible. The count can therefore temporarily include an earlier message. “Read” means the app displayed the latest message. “Sending…” means the message is still a local write. “Sent” means Firestore committed it. Neither indicates whether the recipient understood it. There is no presence service or device-delivery acknowledgement.

## 4. Separate matching from permission

The **Try goal matching** button ranks the directory on the device. In `src/lib/matching.js`, an exact skill phrase adds six points, each matching skill word adds three, each field or title word adds two and each bio word adds one. These are adjustable choices. A score of 21 does not mean a 21% chance of success. The visible reason shows which words contributed.

Try “React Native” and then “build my first iPhone app”. A mobile mentor may fit both goals, even when the second has no exact keyword in the profile. That is where semantic matching could help.

A useful experiment would compare the top three results for 20 fictional goals against rankings chosen by a mentor and mentee. Include vague goals and cases where no one fits. Compare how often at least one suitable person appears, how often the system suggests an unsuitable person and how often the explanation is supported by the profile. Keep the simple version if it works just as well.

For a future AI version, ask permission before processing the goal externally. Use only the goal and selected professional fields. Keep contact details, private chats, demographics and account IDs out of prompts. Filter eligibility and availability in application code, use semantic similarity to rank candidates, and show evidence from their actual profiles. Keep provider credentials on a server. A recommendation never creates a request, approves it or unlocks messages.

## 5. Check the real rules safely

The application policy is in `firestore.rules`. The emergency deny-all policy is in `firestore.lockdown.rules`. Check the starred release in the [Firebase console](https://console.firebase.google.com/project/elevateu-ff555/firestore/databases/-default-/security/rules) for the active policy. Running the checks below does not deploy either file.

This Mac has Firebase CLI in the Node 22.11.0 installation. The first emulator run needs network access to fetch its binary and permission to open localhost ports. Use the project folder in each terminal. The installed dependencies are already in this copy.

```sh
nvm use 22.11.0
npm run test:rules
```

This starts a disposable Firestore emulator and checks signed-out, third-party, mentor and mentee access. The test refuses to run without its expected localhost address. A successful offline lesson or Expo bundle alone cannot validate these rules.

For hands-on testing, start the two emulators in one terminal.

```sh
nvm use 22.11.0
npm run emulators
```

In another terminal, start Expo for a compatible iOS Simulator or Android emulator.

```sh
npm start
```

Use test accounts only. Create a mentor and save skills, then create a mentee. Request mentorship, sign back in as the mentor, accept and exchange messages. Check that both users see one room, the preview updates, the unread badge clears when the newest message is visible and an unrelated account cannot see the conversation. Try declining a different request.

Development defaults to `demo-elevateu` on loopback, with Android emulator host mapping. Photos are disabled locally. Physical phones require separate networking setup. Release builds intentionally require explicit live Firebase configuration. The ignored older firebase.js is unused.

## Before inviting users

- Verify the emulator suite after any rules change. Compare the deployed rules with the tested file, then test on a device with two consenting accounts. Avoid a blanket Firebase deploy.
- Records from the publicly writable period need review. Confirm profile ownership and role, inspect the new collection names for unexpected pre-existing records, and have mentors review what they will list. Preserve a backup before any migration.
- Legacy chats and requests remain untouched and inaccessible under the application policy. Reconcile duplicate rooms and confirm participant identities and consent before importing any history. No automated import has run.
- Check Storage permissions and availability independently before enabling uploads with `EXPO_PUBLIC_ENABLE_AVATARS=true`. Leave it unset while Storage is unavailable. Firebase Authentication and privileged server access are separate from Firestore client rules.

### Questions to try

1. What breaks if the app uses Ada's user ID as the room ID for every mentee?
2. What should happen if a transaction commits but the phone loses the response before the user sees it?
3. Which test would you add before letting a mentee request the same mentor a second time?
