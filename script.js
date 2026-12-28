const API_URL = "https://mansik-santulan-teller.onrender.com";

const OPTIONS = {
  gender: ["Male", "Female"],
  country: ["India", "USA", "Canada", "Australia", "UK", "Germany", "Mexico", "Turkey", "France", "Other"],
  academic_level: ["High School", "Undergraduate", "Graduate"],
  most_used_platform: ["Instagram", "YouTube", "WhatsApp", "Facebook", "Snapchat", "TikTok", "Twitter",
    "LinkedIn", "LINE", "KakaoTalk", "VKontakte", "WeChat"],
  purpose_of_use: ["Entertainment", "Education", "Networking", "News"],
  stress_level: ["Low", "Medium", "High", "Very High"],
};
const NUMERIC = ["age", "avg_daily_usage_hours", "daily_unlocks", "study_hours",
  "physical_activity_hours", "sleep_hours_per_night"];

const $ = (id) => document.getElementById(id);
const form = $("form");

for (const [name, values] of Object.entries(OPTIONS)) {
  const select = form.elements[name];
  select.add(new Option("Select", ""));
  values.forEach((value) => select.add(new Option(value, value)));
}

const labelFor = (name) =>
  form.elements[name]?.closest("label").firstChild.textContent.trim() ?? name;

function showError(message) {
  $("error").textContent = message;
  $("error").hidden = !message;
}

function show(state) {
  ["empty", "loading", "result"].forEach((id) => ($(id).hidden = id !== state));
}

function validate() {
  const problems = [];
  for (const field of form.querySelectorAll("input, select")) {
    const ok = field.checkValidity();
    field.classList.toggle("invalid", !ok);
    field.setAttribute("aria-invalid", !ok);
    if (!ok) problems.push(`${labelFor(field.name)}: ${field.validationMessage}`);
  }
  return problems;
}

// Hide an old score once the inputs change
form.addEventListener("input", (event) => {
  event.target.classList.remove("invalid");
  event.target.removeAttribute("aria-invalid");
  show("empty");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showError("");

  const problems = validate();
  if (problems.length) {
    showError(problems.join("\n"));
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  NUMERIC.forEach((key) => (data[key] = Number(data[key])));

  // Lock the form so inputs cannot change while the request is running
  const controls = form.querySelectorAll("fieldset, button");
  controls.forEach((el) => (el.disabled = true));
  show("loading");
  document.querySelector("aside").scrollIntoView({ block: "nearest" });

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 422) {
      const { detail } = await response.json();
      throw new Error(detail.map((d) => `${labelFor(d.loc.at(-1))}: ${d.msg}`).join("\n"));
    }
    if (!response.ok) {
      throw new Error(`The server returned error ${response.status}. Check the terminal for details.`);
    }

    const result = await response.json();
    $("score").textContent = result.predicted_mental_health_score.toFixed(2);
    show("result");
  } catch (error) {
    show("empty");
    // fetch throws TypeError when the server is down or a crash response lacks CORS headers
    const unreachable = error instanceof TypeError || error.name === "TimeoutError";
    showError(unreachable
      ? "Could not get a response from the API. Check that uvicorn is running and look at its terminal for errors."
      : error.message);
  } finally {
    controls.forEach((el) => (el.disabled = false));
  }
});
