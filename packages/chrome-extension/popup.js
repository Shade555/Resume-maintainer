const baseUrlInput = document.getElementById("baseUrl");
const tokenInput = document.getElementById("token");
const syncBtn = document.getElementById("syncBtn");
const statusEl = document.getElementById("status");

chrome.storage.local.get(["commitcvUrl", "commitcvToken"], (data) => {
  if (data.commitcvUrl) baseUrlInput.value = data.commitcvUrl;
  if (data.commitcvToken) tokenInput.value = data.commitcvToken;
});

function scrapeProfileDom() {
  const getText = (sel) => document.querySelector(sel)?.textContent?.trim() || "";
  const name = getText("h1");
  const label = getText(".text-body-medium.break-words");
  const location = getText(".text-body-small.inline.t-black--light.break-words");

  const experienceSection = Array.from(document.querySelectorAll("section")).find((s) =>
    s.querySelector("#experience")
  );
  const work = [];
  if (experienceSection) {
    experienceSection.querySelectorAll("li.artdeco-list__item").forEach((li, idx) => {
      const spans = Array.from(li.querySelectorAll('span[aria-hidden="true"]'))
        .map((el) => el.textContent?.trim() || "")
        .filter(Boolean);
      if (spans.length >= 2) {
        work.push({
          id: `ext-work-${idx + 1}`,
          position: spans[0],
          company: spans[1].split("·")[0].trim(),
          location: "",
          startDate: spans[2]?.split(" - ")[0]?.trim() || "",
          endDate: spans[2]?.split(" - ")[1]?.split("·")[0]?.trim() || "Present",
          highlights: spans.slice(3, 5).map((txt, bIdx) => ({
            id: `ext-wh-${idx + 1}-${bIdx + 1}`,
            text: txt,
            source: "linkedin",
            locked: false,
          })),
        });
      }
    });
  }

  return {
    basics: {
      name,
      label,
      location,
      linkedin: window.location.href.split("?")[0],
    },
    work,
  };
}

syncBtn.addEventListener("click", async () => {
  const baseUrl = baseUrlInput.value.trim().replace(/\/+$/, "");
  const token = tokenInput.value.trim();

  if (!token) {
    statusEl.style.color = "#f87171";
    statusEl.textContent = "Paste your ingest token from Settings first.";
    return;
  }

  chrome.storage.local.set({ commitcvUrl: baseUrl, commitcvToken: token });
  statusEl.style.color = "#fbbf24";
  statusEl.textContent = "Reading active LinkedIn tab locally...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url?.includes("linkedin.com/in/")) {
      throw new Error("Open your LinkedIn profile (linkedin.com/in/...) first.");
    }

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scrapeProfileDom,
    });

    const res = await fetch(`${baseUrl}/api/ingest/linkedin-json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(result),
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);

    statusEl.style.color = "#34d399";
    statusEl.textContent = `Synced @${json.username} (${json.workImported} roles).`;
  } catch (err) {
    statusEl.style.color = "#f87171";
    statusEl.textContent = err.message || "Sync failed";
  }
});
