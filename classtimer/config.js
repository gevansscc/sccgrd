// ---- Your classes ----
// To add a class, copy a line. The first part goes in the address (?class=grd401):
// lowercase letters, numbers and dashes only. "time" is the session length in minutes.
// Two sections of one course need a line each, such as "grd401-a" and "grd401-b".
// To give one class its own title, add it to that class's line: title: "Logo review"
export const defaultTitle = "Class Review";
export const classes = {
  "grd401": {name: "GRD 401", time: 5},
  "grd423": {name: "GRD 423", time: 5},
  "grd603": {name: "GRD 603", time: 5},
  "grd619": {name: "GRD 619", time: 5},
};

// ---- Firebase ----
// Paste your Firebase web app settings here (Project settings > Your apps > SDK setup).
// These values are public by design. They are not passwords, and the access rules protect the list.
// Never put a service account key (a .json file with "private_key") in this repository.
// Set this to null to run without Firebase, using only names typed on your page.
export const firebaseConfig = {
  apiKey: "AIzaSyACx0l7pdyicJ409acI5HKGGb3JU8wLi2o",
  authDomain: "review-queue-8904d.firebaseapp.com",
  projectId: "review-queue-8904d",
  storageBucket: "review-queue-8904d.firebasestorage.app",
  messagingSenderId: "1021908720005",
  appId: "1:1021908720005:web:40005c8ecc9d4585c04cec"
};
