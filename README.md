KrikBuzz Live 🏏
KrikBuzz Live is a cricket-focused web application built with React, TypeScript, and Vite. It brings live-match score information, a simulated ball-by-ball match experience, fan predictions, an AI cricket assistant, fan chat, and a browser-based database explorer into one interface.
Important: The ball-by-ball match shown on the Home page is a simulation, not a real cricket match. Live match information is fetched separately from CricAPI when an API key is configured.

1. The Problem
Cricket fans often have to move between different platforms to follow a match, check score updates, discuss the game, and interact with other fans. These experiences can feel disconnected.

There is also an opportunity to make watching a match more interactive. Instead of only viewing a score, fans can try predicting the next delivery, follow how their predictions perform, and ask questions about the match situation.

KrikBuzz Live explores how these features can be brought together in one simple web application.
2. The Solution
KrikBuzz Live provides a single interface with several connected cricket features:
- A live-match section that retrieves current match information from CricAPI.
- A simulated match that updates ball by ball and displays the score, overs, wickets, commentary, and over history.
- A prediction feature where a user can predict the next delivery and earn points when the prediction is correct.
- A leaderboard based on prediction results saved in the current browser.
- An AI assistant that answers questions using the simulated match context through the Groq API.
- A local fan chat for trying out message interactions.
- A database explorer to inspect, search, import, export, and clear locally stored application data.
The application uses browser storage for its local demo data, so it can retain that data between visits on the same browser.
3. Features
🏏 Home — Simulated Live Match
- Displays a simulated India run chase against a target of 215.
- Updates the score as simulated deliveries are generated.
- Shows runs, wickets, overs, target, run rate, and required run rate.
- Displays the current batter and bowler, recent deliveries, commentary, and over history.
- Allows the user to pause or resume the simulation and start a new demo match.
📡 Live Matches
- Retrieves currently running matches from CricAPI.
- Displays match names, status, and available innings scores.
- Provides a manual refresh button.
- Attempts to refresh automatically every 15 minutes.
- Keeps the last successfully retrieved live-match list in local storage so it can still be displayed if a later request fails.
🎯 Predictions
- Lets a user predict the next delivery: 0, 1, 2, 3, 4, 6, WICKET, or EXTRA.
- Locks predictions shortly before the next simulated delivery.
- Awards 10 points for a correct outcome and 15 points for a correct wicket prediction.
- Tracks pending, correct, and incorrect predictions.
🏆 Leaderboard
- Calculates points and prediction accuracy from completed predictions.
- Ranks users by points.
- Uses data stored in the current browser; it is not a shared, global leaderboard.
🤖 AI Assistant
- Accepts questions about the simulated match.
- Sends the user's question and a short match context to the Groq chat completions API.
- Displays the AI-generated answer with the question.
- Instructs the model to use the supplied match data and label forecasts as estimates.
AI responses are estimates and should not be treated as guaranteed match outcomes.
💬 Fan Chat
- Allows users to enter messages under a browser-stored username.
- Saves messages locally in the browser.
- This is a local demo chat, not a real-time chat service shared between different users or devices.
🗄️ Database Explorer
- Uses IndexedDB with the database name KrikBuzzDB.
- Organizes data into five object stores: matches, deliveries, predictions, ai, and chats.
- Allows records to be filtered and inspected.
- Supports exporting data as krikbuzz-data.json and importing a compatible JSON export.
- Allows an individual store or all stores to be cleared.
📶 Offline Awareness
- Detects browser online/offline status.
- Displays an offline notice when the browser loses its connection.
- Previously saved IndexedDB history remains available locally.
- Live score retrieval and AI requests require an internet connection.
4. Technology Stack
Technology	Purpose
React	Builds the user interface using components and state
TypeScript	Adds static typing to the application
Vite	Development server and frontend build tool
CSS	Application styling
IndexedDB	Stores matches, deliveries, predictions, AI messages, and chat messages locally
Local Storage	Stores the username, current demo match ID, and cached live-match list
CricAPI	Supplies current cricket match information
Groq API	Generates AI responses for match-related questions
Lucide React	Supplies interface icons
5. How the Application Works
A. Local match simulation
1. The application loads previously saved records from IndexedDB.
2. It selects the current demo match ID from local storage or creates a new one.
3. A timer triggers the next simulated delivery.
4. The delivery is generated from a predefined set of possible outcomes.
5. The application recalculates the score, wickets, overs, and match status.
6. The delivery and updated match record are saved in IndexedDB.
7. Any pending prediction for that delivery is evaluated and updated.
8. The interface refreshes to show the latest information.
B. Live match retrieval
1. The application reads VITE_CRICKET_API_KEY from the Vite environment.
2. It sends a request to CricAPI's current matches endpoint.
3. It filters the response to matches that have started and have not ended.
4. It displays the returned match information.
5. It saves the latest successful response in local storage.
6. If a request fails, the application reports the issue and can continue showing the last saved list.
C. AI question and answer flow
1. The user enters a question in the AI Assistant section.
2. The application reads VITE_GROQ_API_KEY.
3. It prepares a short context containing the simulated score, target, overs, and recent deliveries.
4. It sends the context and question to the Groq chat completions endpoint.
5. The returned answer is saved in the local IndexedDB ai store and displayed.
D. Prediction flow
1. The user selects an expected next-ball outcome.
2. The prediction is saved with the username, match ID, and delivery identifier.
3. When the simulated delivery is generated, the application compares the actual outcome with the saved prediction.
4. It marks the prediction as correct or incorrect and awards points.
5. The leaderboard is calculated from the completed predictions stored in the browser.
6. Project Setup
Prerequisites
- Node.js (use a current supported LTS release).
- npm.
- A CricAPI API key for live-match retrieval.
- A Groq API key for the AI Assistant.
Installation
Clone the repository and move into the project directory:
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd <YOUR_PROJECT_FOLDER>
Install dependencies:
npm install
Environment variables
Create a file named .env in the project root:
VITE_CRICKET_API_KEY=your_cricapi_key
VITE_GROQ_API_KEY=your_groq_api_key
Replace the example values with your own API keys.

Restart the Vite development server after changing environment variables.

Security warning: Vite variables prefixed with VITE_ are exposed to the browser-side application. The current code calls CricAPI and Groq directly from the frontend, so these keys must not be considered secret. Do not use this approach for production with private API keys. Move API calls to a backend server and keep the keys in the backend environment instead.
Run the development server
npm run dev
Vite will print the local development address in the terminal. Open that address in your browser.
Create a production build
npm run build
Preview the production build locally
npm run preview
These commands assume the project uses the standard Vite npm scripts. If the scripts in package.json differ, use the commands defined there.
7. Data Storage
KrikBuzz Live currently uses browser-side storage rather than a remote application database.
Storage	Data
IndexedDB (KrikBuzzDB)	Match records, delivery records, predictions, AI conversations, and fan chat messages
Local Storage	Current username, current demo match ID, and cached live-match list
Important storage limitations
- Data is associated with the browser and device where it was created.
- Clearing browser site data may remove locally stored application data.
- Different users or devices do not automatically share predictions, chat messages, or leaderboard results.
- The JSON export/import feature provides a way to back up and restore compatible local data.
8. Current Scope and Limitations
This section is important because the application combines real API data with local demonstration features.
Area	Current implementation
Live match scores	Retrieved from CricAPI when configured
Home-page match	Simulated match with predefined teams and target
Ball-by-ball outcomes	Randomly generated from a predefined outcome pool
Predictions	Stored and evaluated locally in the browser
Leaderboard	Browser-local; not shared across users
AI Assistant	Uses Groq with simulated match context
Fan Chat	Local browser demo; not multi-user real-time chat
Database	IndexedDB in the browser; no backend database
Authentication	No secure user authentication system is implemented
API key handling	Frontend environment variables; not suitable for protecting secrets in production
The application should therefore be understood as a frontend prototype/demo with a CricAPI integration, not as a complete production cricket platform.
9. Possible Future Improvements
- Add a backend API to protect third-party API keys.
- Connect a server-side database so users can share data across devices.
- Add proper registration, login, and user profiles.
- Build real-time multi-user fan chat using WebSockets or a similar technology.
- Make predictions available to authenticated users across devices.
- Connect ball-by-ball data from a reliable live cricket data provider instead of generating demo deliveries.
- Add automated tests for score calculation, prediction evaluation, data import/export, and API error handling.
- Improve loading, empty, and error states.
- Add deployment configuration and production monitoring.
10. Repository Structure
The exact folder structure depends on the files included in the repository. A typical Vite React TypeScript project may look like this:
krikbuzz-live/
├── public/
│   └── favicon.svg
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   └── ...
├── .env                 # Local API keys; do not commit
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
This is an illustrative structure, not a verified inventory of every file in the repository.
11. Environment and GitHub Safety
Do not commit your real .env file or publish API keys in source code.

Make sure .env is included in .gitignore, for example:
node_modules/
dist/
.env
.env.*
!.env.example
You can commit an .env.example file containing placeholder values:
VITE_CRICKET_API_KEY=your_cricapi_key
VITE_GROQ_API_KEY=your_groq_api_key
If a real key has already been pushed to a public repository, remove it from the repository and rotate/revoke it with the provider. Deleting the file in a later commit does not make an exposed key safe again.
12. Summary
KrikBuzz Live is a React + Vite cricket web application prototype that combines live-match retrieval with an interactive simulated match experience. It demonstrates frontend state management, browser persistence with IndexedDB and Local Storage, third-party API integration, AI-powered responses, prediction scoring, and data import/export.

Its central idea is to make cricket following more interactive by bringing scores, predictions, match discussion, and AI assistance together in one place.
Disclaimer
KrikBuzz Live is an independent demonstration project. The simulated match, generated deliveries, predictions, and AI forecasts are for demonstration and entertainment purposes. Live-match information depends on the configured third-party cricket API and its availability.