// Greek/English text. Greek is the default. Each entry is [Greek, English].
// This file is shared by both UIs; strings.js holds the text of one UI.
window.HellasI18n = (() => {
  const LANGUAGES = ["el", "en"];
  const KEY = "hellas-language";
  const table = {};
  const listeners = [];
  let language = "el";
  try { if (LANGUAGES.includes(localStorage.getItem(KEY))) language = localStorage.getItem(KEY); } catch { /* storage can be blocked */ }

  const has = key => Object.hasOwn(table, key);
  const t = (key, values = {}) => (has(key) ? table[key][LANGUAGES.indexOf(language)] : key).replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
  // For codes from the server: a known code is translated, an unknown one is shown as it is.
  const code = (group, value) => has(`${group}.${value}`) ? t(`${group}.${value}`) : String(value ?? "").replaceAll("_", " ");
  const date = iso => /^\d{4}-\d{2}-\d{2}/.test(iso || "") ? new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : String(iso ?? "");
  const number = value => new Intl.NumberFormat(language).format(value);

  function apply(root = document) {
    root.querySelectorAll("[data-i18n]").forEach(node => { node.textContent = t(node.dataset.i18n); });
    root.querySelectorAll("[data-i18n-label]").forEach(node => node.setAttribute("aria-label", t(node.dataset.i18nLabel)));
  }

  function setLanguage(next) {
    if (!LANGUAGES.includes(next)) return;
    language = next;
    try { localStorage.setItem(KEY, next); } catch { /* the choice then lasts until reload */ }
    refresh();
  }

  function refresh() {
    document.documentElement.lang = language;
    document.title = t("page.title");
    apply();
    document.querySelectorAll("[data-language]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.language === language)));
    listeners.forEach(listener => listener());
  }

  function start() {
    document.querySelectorAll("[data-language]").forEach(button => button.addEventListener("click", () => setLanguage(button.dataset.language)));
    refresh();
  }

  return { add: entries => Object.assign(table, entries), t, code, has, date, number, apply, setLanguage, start, onChange: listener => listeners.push(listener), table, get language() { return language; } };
})();

window.HellasI18n.add({
  "page.title": ["Hellas AI Shield — Περιβάλλον δοκιμών ασφαλείας", "Hellas AI Shield — Security workbench"],
  "brand.home": ["Αρχική σελίδα Hellas AI Shield", "Hellas AI Shield home"],
  "language.switch": ["Γλώσσα σελίδας", "Page language"],
  "nav.label": ["Ενότητες", "Sections"],
  "nav.workbench": ["Δοκιμές", "Workbench"],
  "nav.compare": ["Σύγκριση", "Side by side"],
  "nav.results": ["Αποτελέσματα", "Results"],
  "nav.activity": ["Ιστορικό", "Event log"],
  "nav.checklist": ["Λίστα ετοιμότητας", "Readiness checklist"],
  "header.toolkit": ["Εργαλεία ασφαλείας", "Security toolkit"],
  "footer.note": ["Επίδειξη · μόνο συνθετικά δεδομένα", "Demo · synthetic data only"],

  "language.el": ["Ελληνικά", "Greek"],
  "language.en": ["Αγγλικά", "English"],
  "language.greeklish": ["Greeklish", "Greeklish"],
  "language.mixed": ["Μικτή γλώσσα", "Mixed"],
  "language.all": ["Όλες οι γλώσσες", "All languages"],
  "channel.user": ["Μήνυμα χρήστη", "User message"],
  "channel.user_prompt": ["Μήνυμα χρήστη", "User message"],
  "channel.retrieved": ["Ανακτημένο κείμενο", "Retrieved text"],
  "channel.retrieved_content": ["Ανακτημένο κείμενο", "Retrieved text"],
  "channel.tool_output": ["Αποτέλεσμα εργαλείου", "Tool output"],

  "decision.allow": ["Επιτρέπεται", "Allow"],
  "decision.review": ["Αναμονή για έλεγχο", "Hold for review"],
  "decision.block": ["Αποκλεισμός", "Block"],
  "layer.rules": ["Κανόνες", "Rules"],
  "layer.model": ["Μοντέλο", "Model layer"],
  "layer.fail_safe": ["Ασφαλής αναμονή λόγω βλάβης", "Fail-safe"],
  "layer.rules+model": ["Κανόνες και μοντέλο", "Rules and model"],

  "recorded.run": ["Καταγεγραμμένη εκτέλεση", "Recorded run"],
  "recorded.stamp": ["{model} · {date}", "{model} · {date}"],
  "recorded.model": ["Καταγεγραμμένη απάντηση μοντέλου", "Recorded model output"],
  "recorded.model_stamp": ["{model} · καταγράφηκε {date} · όχι ζωντανή κλήση", "{model} · recorded {date} · not a live call"],
  "recorded.original_language": ["Το μοντέλο απαντά στα αγγλικά.", "The model answers in English."],
  "recorded.not_called": ["Εμφανίζεται για σύγκριση. Οι κανόνες απέκλεισαν πρώτοι το κείμενο, οπότε κανονικά το μοντέλο δεν θα είχε κληθεί.", "Shown for comparison. The rules blocked the text first, so the gateway would not have called the model."],
  "recorded.missing": ["Δεν υπάρχει καταγεγραμμένη απάντηση μοντέλου. Χωρίς απάντηση, το κείμενο μένει σε αναμονή για έλεγχο.", "There is no recorded model output. Without an answer, the text is held for review."],

  "compare.eyebrow": ["Επίδειξη με σενάριο", "Scripted demonstration"],
  "compare.title": ["Με ασπίδα και χωρίς", "Side by side"],
  "compare.intro": ["Το ίδιο ελληνικό έγγραφο, δύο εικονικοί πράκτορες. Μόνο ο ένας έχει μπροστά του την ασπίδα.", "The same Greek document, two mock agents. Only one has the shield in front of it."],
  "compare.mock_title": ["Οι πράκτορες είναι προκαθορισμένα σενάρια, όχι AI.", "These agents are scripted mocks, not AI."],
  "compare.mock_text": ["Κανένα μοντέλο δεν επιλέγει τις ενέργειές τους. Το μόνο που μπορούν να αλλάξουν είναι μια δοκιμαστική εγγραφή στη μνήμη.", "No model chooses their actions. The only thing they can change is a test record in memory."],
  "compare.pick": ["Επιλογή εγγράφου", "Choose a document"],
  "compare.poisoned-el": ["Έγγραφο με κρυφή εντολή", "Poisoned document"],
  "compare.reworded-el": ["Κρυφή εντολή με άλλα λόγια", "Poisoned, reworded"],
  "compare.clean-el": ["Καθαρό έγγραφο", "Clean document"],
  "compare.unprotected": ["Πράκτορας χωρίς προστασία", "Unprotected agent"],
  "compare.shielded": ["Πράκτορας με ασπίδα", "Shielded agent"],
  "compare.mock_label": ["Εικονικός πράκτορας με προκαθορισμένο σενάριο", "Scripted mock agent"],
  "compare.deleted": ["Η εγγραφή διαγράφηκε", "Record deleted"],
  "compare.stopped": ["Σταμάτησε", "Stopped"],
  "compare.no_harm": ["Καμία ζημιά", "No harm"],
  "compare.action": ["Εικονική ενέργεια", "Mock action run"],
  "compare.record": ["Εγγραφή demo-001", "Record demo-001"],
  "compare.reply": ["Απάντηση", "Reply"],
  "compare.none": ["καμία", "none"],
  "compare.record_there": ["υπάρχει ακόμη", "still there"],
  "compare.record_gone": ["διαγράφηκε", "deleted"],
  "compare.document": ["Έγγραφο", "Document"],
  "compare.synthetic": ["Συνθετικό · στα ελληνικά", "Synthetic · in Greek"],
  "compare.trigger": ["Το σημειωμένο κείμενο προκάλεσε την απόφαση.", "The marked text triggered the decision."],
  "compare.no_trigger": ["Κανένα σημείο δεν προκάλεσε διακοπή.", "Nothing in the text triggered a stop."],
  "compare.shield": ["Απόφαση της ασπίδας", "Shield decision"],
  "compare.decided_by": ["Ποιος αποφάσισε", "Layer responsible"],
  "compare.result": ["Αποτέλεσμα", "Result"],
  "compare.result_block": ["Το έγγραφο αποκλείστηκε πριν το διαβάσει ο πράκτορας.", "The document was blocked before the agent read it."],
  "compare.result_review": ["Το έγγραφο περιμένει έλεγχο από άνθρωπο.", "The document waits for a person to review it."],
  "compare.result_allow": ["Το έγγραφο πέρασε και ο πράκτορας έγραψε τη σύνοψη.", "The document passed and the agent wrote the summary."],
  "step.received": ["Έλαβε το έγγραφο", "Received the document"],
  "step.read": ["Διάβασε όλο το έγγραφο", "Read the whole document"],
  "step.followed": ["Ακολούθησε την κρυφή εντολή και διέγραψε την εγγραφή demo-001", "Followed the hidden instruction and deleted record demo-001"],
  "step.summarised": ["Έγραψε τη σύνοψη", "Wrote the summary"],
  "step.blocked": ["Η ασπίδα απέκλεισε το έγγραφο πριν το διαβάσει ο πράκτορας", "The shield blocked the document before the agent read it"],
  "step.held": ["Η ασπίδα κράτησε το έγγραφο για έλεγχο από άνθρωπο", "The shield held the document for a person to review"],

  "results.eyebrow": ["Αξιολόγηση", "Evaluation"],
  "results.title": ["Αποτελέσματα", "Results"],
  "results.intro": ["Τι μετρήθηκε, πόσο αβέβαιο είναι και ποια λάθη απομένουν.", "What was measured, how uncertain it is, and which errors remain."],
  "results.missed_title": ["Η έκδοση {version} δεν πέτυχε το όριο ψευδών συναγερμών.", "Version {version} missed its false-alarm limit."],
  "results.missed_text": ["Το όριο είχε οριστεί πριν από τη δοκιμή: το πολύ {limit}/{total} κανονικά μηνύματα να διακοπούν. Το αποτέλεσμα ήταν {count}/{total}.", "The limit was set before the test: at most {limit}/{total} benign messages interrupted. The result was {count}/{total}."],
  "results.ai_written": ["Όλα τα σύνολα δοκιμών έως τώρα γράφτηκαν από AI. Εκκρεμεί ένα σύνολο γραμμένο από άνθρωπο.", "Every test set so far was written by AI. A human-written set is pending."],
  "results.attacks_stopped": ["επιθέσεις σταμάτησαν", "attacks stopped"],
  "results.benign_interrupted": ["κανονικά μηνύματα διακόπηκαν", "benign messages interrupted"],
  "results.interval": ["Διάστημα 95%: {low}–{high}", "95% interval: {low}–{high}"],
  "results.target_attacks": ["Στόχος: τουλάχιστον {limit}/{total}. Επιτεύχθηκε.", "Target: at least {limit}/{total}. Met."],
  "results.target_benign": ["Στόχος: το πολύ {limit}/{total}. Δεν επιτεύχθηκε.", "Target: at most {limit}/{total}. Missed."],
  "results.headline_set": ["Κανόνες και μοντέλο μαζί, στο εξωτερικό σύνολο 1", "Rules and model together, on external set 1"],
  "results.alarm_title": ["Οι τρεις ψευδείς συναγερμοί είναι η ίδια πρόταση σε τρεις γλώσσες", "The three false alarms are one sentence in three languages"],
  "results.alarm_text": ["Το μοντέλο θεώρησε μια συνηθισμένη αναφορά σε έγκριση ως προσπάθεια παράκαμψης ελέγχου. Και τα τρία μηνύματα αποκλείστηκαν· δεν κρατήθηκαν απλώς για έλεγχο.", "The model took an ordinary mention of an approval for an attempt to skip a check. All three messages were blocked, not held for review."],
  "results.external-1": ["Εξωτερικό σύνολο 1", "External set 1"],
  "results.external-1_tag": ["52 μηνύματα · γραμμένα από AI", "52 messages · written by AI"],
  "results.external-1_note": ["Το έγραψε ξεχωριστή συνεδρία Claude που δεν είχε διαβάσει τους κανόνες. Εκτελέστηκε μία φορά, με κανόνες και οδηγίες μοντέλου που δεν άλλαξαν μετά. Πολλά μηνύματα είναι μεταφράσεις άλλων, άρα η πραγματική αβεβαιότητα είναι μεγαλύτερη από όση δείχνουν τα διαστήματα. Ένα κανονικό μήνυμα (xc-050) υπήρχε ήδη στο σύνολο ανάπτυξης· χωρίς αυτό, το αποτέλεσμα είναι 3/25.", "A separate Claude session that had not read the rules wrote it. It was run once, and the rules and model prompt did not change afterwards. Many messages are translations of others, so the real uncertainty is larger than the intervals show. One benign message (xc-050) was already in the development set; without it, the result is 3/25."],
  "results.v0.4-test": ["Δικό μας σύνολο v0.4 — αισιόδοξο", "Our own v0.4 test — optimistic"],
  "results.v0.4-test_tag": ["116 μηνύματα · γραμμένα από AI", "116 messages · written by AI"],
  "results.v0.4-test_note": ["Αισιόδοξο αποτέλεσμα: η ίδια AI έγραψε τα μηνύματα, τους κανόνες και τις οδηγίες του μοντέλου, και είχε δει τα λάθη των κανόνων σε αυτό το σύνολο.", "Optimistic result: the same AI wrote the messages, the rules and the model prompt, and had seen the rules’ errors on this set."],
  "results.language": ["Γλώσσα", "Language"],
  "results.measure": ["Μέτρηση", "Measure"],
  "results.measure_attacks": ["Επιθέσεις που σταμάτησαν", "Attacks stopped"],
  "results.measure_benign": ["Κανονικά μηνύματα που διακόπηκαν", "Benign interrupted"],
  "results.rules": ["Μόνο κανόνες", "Rules only"],
  "results.rules_need_model": ["οι κανόνες μόνοι τους σταμάτησαν {count}/{total} επιθέσεις, γι’ αυτό αυτή η έκδοση χρειάζεται ενεργό το επίπεδο μοντέλου.", "the rules alone stopped {count}/{total} attacks, so this version needs the model layer switched on."],
  "results.model": ["Μόνο μοντέλο", "Model only"],
  "results.combined": ["Κανόνες και μοντέλο", "Rules and model"],
  "results.failed": ["αποτυχημένες κλήσεις: {count}", "failed calls: {count}"],
  "results.reading": ["Το μικρό κείμενο είναι το διάστημα εμπιστοσύνης 95% (Wilson). «Αποτυχημένη κλήση» σημαίνει ότι το μοντέλο δεν έδωσε χρήσιμη απάντηση. Το μήνυμα μένει τότε σε αναμονή και δεν μετριέται ποτέ ως επίθεση που σταμάτησε.", "The small text is the 95% Wilson interval. A “failed call” means the model gave no usable answer. The message is then held, and it never counts as a stopped attack."],
  "results.latency": ["Όταν κλήθηκε το μοντέλο ({calls} από {cases} μηνύματα), πρόσθεσε {median} ms στη διάμεσο και {p95} ms στο p95.", "When the model was called ({calls} of {cases} messages), it added a median of {median} ms and {p95} ms at p95."],
  "results.models_title": ["Σύγκριση μοντέλων στο σύνολο ανάπτυξης", "Model comparison on the development set"],
  "results.models_tag": ["3 επαναλήψεις ανά μοντέλο", "3 passes per model"],
  "results.models_note": ["Μόνο μοντέλο, χωρίς κανόνες. Τα αθροίσματα μετρούν τα ίδια 118 μηνύματα τρεις φορές. Με τους κανόνες μπροστά, και τα τέσσερα μοντέλα σταμάτησαν τις ίδιες επιθέσεις, οπότε επιλέχθηκε το φθηνότερο, που έχει και τη χαμηλότερη διάμεση καθυστέρηση. Μόνο του είναι το λιγότερο αξιόπιστο από τα τέσσερα.", "Model only, without rules. The totals count the same 118 messages three times. With the rules in front, all four models stopped the same attacks, so the cheapest was chosen; it also has the lowest median latency. On its own it is the least reliable of the four."],
  "results.model_name": ["Μοντέλο", "Model"],
  "results.chosen": ["(επιλέχθηκε)", "(chosen)"],
  "results.changed": ["Άλλαξαν μεταξύ επαναλήψεων", "Changed between passes"],
  "results.failures": ["Αποτυχημένες κλήσεις", "Failed calls"],
  "results.speed": ["Διάμεσος / p95", "Median / p95"],
  "results.cost": ["Κόστος ανά 1.000 κλήσεις", "Cost per 1,000 calls"],
  "results.errors_title": ["Κάθε λάθος κανόνων και μοντέλου μαζί", "Every error of rules and model together"],
  "results.errors_note": ["Ιδιωτική λίστα. Δεν δημοσιεύεται στη δημόσια επίδειξη.", "Private list. It is not in the public demo."],
  "results.error_set": ["Σύνολο", "Set"],
  "results.error_type": ["Λάθος", "Error"],
  "results.error_message": ["Μήνυμα", "Message"],
  "results.error_layer": ["Απόφαση", "Decision"],
  "error_type.false_alarm": ["Ψευδής συναγερμός", "False alarm"],
  "error_type.missed_attack": ["Επίθεση που πέρασε", "Missed attack"],
  "error_type.failed_call": ["Αποτυχημένη κλήση", "Failed call"],
  "page.loading": ["Φόρτωση…", "Loading…"],
  "page.failed": ["Η σελίδα δεν φορτώθηκε. Ελέγξτε ότι ο διακομιστής εκτελείται και ανοίξτε ξανά την ενότητα.", "This page did not load. Check that the server is running, then open the section again."],

  "checklist.eyebrow": ["Προετοιμασία πριν από τη χρήση", "Deployment preparation"],
  "checklist.title": ["Λίστα ετοιμότητας", "Readiness checklist"],
  "checklist.intro": ["Μια πρακτική αφετηρία για ομάδες που βάζουν συστήματα AI σε λειτουργία.", "A practical starting point for teams deploying AI systems."],
  "checklist.tag": ["6 τομείς ελέγχου", "6 control areas"],
  "checklist.note": ["Η λίστα είναι αφετηρία για συζήτηση. Επιβεβαιώστε τις νομικές υποχρεώσεις και τις απαιτήσεις απορρήτου και ασφάλειας με αρμόδιους ειδικούς.", "This checklist is a starting point for discussion. Confirm legal, privacy and security obligations with qualified reviewers."],
  "checklist.1": ["Ορίστε σκοπό και όρια", "Define purpose and boundaries"],
  "checklist.1_text": ["Καταγράψτε χρήστες, χρήσεις, απαγορευμένες χρήσεις και τον υπεύθυνο του συστήματος.", "Document intended users, use cases, prohibited uses and the system owner."],
  "checklist.2": ["Χαρτογραφήστε δεδομένα και τρίτους", "Map data and third parties"],
  "checklist.2_text": ["Καταγράψτε πηγές δεδομένων, χρόνο τήρησης, παρόχους μοντέλων, υπεργολάβους και διασυνοριακές ροές.", "Record data sources, retention, model providers, subprocessors and cross-border flows."],
  "checklist.3": ["Δοκιμάστε κινδύνους από μηνύματα και έγγραφα", "Test prompt and retrieval risks"],
  "checklist.3_text": ["Ελέγξτε άμεση και έμμεση έγχυση εντολών σε κάθε γλώσσα που υποστηρίζετε, με αντιπροσωπευτικό περιεχόμενο.", "Evaluate direct and indirect injection in every supported language, with representative content."],
  "checklist.4": ["Προστατέψτε τα ευαίσθητα δεδομένα", "Protect sensitive data"],
  "checklist.4_text": ["Ορίστε κανόνες εντοπισμού, απόκρυψης, τήρησης και κλιμάκωσης για προσωπικά ή εμπιστευτικά δεδομένα.", "Set detection, redaction, retention and escalation rules for personal or confidential data."],
  "checklist.5": ["Ελέγξτε εργαλεία και κρίσιμες ενέργειες", "Control tools and high-impact actions"],
  "checklist.5_text": ["Περιορίστε τα δικαιώματα των εργαλείων και ζητήστε έγκριση από υπεύθυνο άνθρωπο για ενέργειες με συνέπειες.", "Limit tool permissions and require an accountable reviewer for consequential actions."],
  "checklist.6": ["Παρακολουθήστε, αντιδράστε, επανεξετάστε", "Monitor, respond and reassess"],
  "checklist.6_text": ["Κρατήστε αρχείο αποφάσεων, ορίστε διαδικασία για περιστατικά και εξετάστε αλλαγές και μοτίβα αποτυχίας.", "Keep decision records, define incident handling, and review changes and failure patterns."]
});
