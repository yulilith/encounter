/* The settings page: one field for the API key, kept in this browser's local storage for the extension. */
const key = document.getElementById("key"), said = document.getElementById("said");

chrome.storage.local.get("apiKey").then(({ apiKey }) => {
  if (apiKey) { key.placeholder = "a key is saved (ends " + apiKey.slice(-4) + ")"; }
});

document.getElementById("save").addEventListener("click", async () => {
  const v = key.value.trim();
  if (!v) { said.textContent = "paste a key first"; return; }
  await chrome.storage.local.set({ apiKey: v });
  key.value = ""; key.placeholder = "a key is saved (ends " + v.slice(-4) + ")";
  said.textContent = "saved";
});

document.getElementById("clear").addEventListener("click", async () => {
  await chrome.storage.local.remove("apiKey");
  key.value = ""; key.placeholder = "sk-ant-…";
  said.textContent = "removed";
});
