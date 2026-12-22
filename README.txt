TOGETHER WATCH — STARTER PROJECT

Important:
This is a starter prototype, not a finished store-ready app. It needs Firebase setup and internet access. The direct MP4 player supports basic sync. Local files are NOT uploaded: both phones must choose the same file. YouTube playback is embedded, but synchronized YouTube controls are not implemented in this first starter.

EASIEST PHONE-ONLY SETUP
1. Open https://console.firebase.google.com/ in Chrome and sign in.
2. Create a project named together-watch.
3. Add a Web App (</> icon) and copy the Firebase config.
4. In Firebase, open Build > Realtime Database > Create Database.
5. For a private test only, use temporary test rules:
   {
     "rules": {
       "rooms": {
         "$room": {
           ".read": true,
           ".write": true
         }
       }
     }
   }
   WARNING: These rules are public and NOT safe for real use. Do not put private information in this test app. Before sharing broadly, add Firebase Authentication and secure room rules.
6. Open app.js and replace the PASTE_ values in firebaseConfig with your Firebase web config. Set databaseURL to the exact URL shown by Firebase.
7. Upload all files to a static host that supports HTTPS and ES modules (for example GitHub Pages). Open the hosted URL on both Android phones.
8. One person creates a room and sends the 6-character code to the other person.

HOW TO TEST
- Test with a direct MP4 URL that permits embedding/hotlinking.
- For Local File, each person selects the same video on their own phone.
- Room sync currently covers HTML video play/pause/seek. YouTube sync and video calling are future improvements.

No movie files are included. Only use videos you own or have permission to watch/share.
