(() => {
    const defaults = {
        darkTheme: false,
        educationMode: false,
        filterStrength: "Balanced",
        breakReminder: "After 15 minutes",
        topics: ["Science", "Technology"]
    };

    async function initializePopup() {
        const darkTheme = document.getElementById("dark-theme");
        const educationMode = document.getElementById("education-mode");
        const filterStrength = document.getElementById("filter-strength");
        const breakReminder = document.getElementById("break-reminder");
        const searchButton = document.getElementById("find-videos");

        const topicInputs = [
            ...document.querySelectorAll(".topic input")
        ];

        const footer = document.querySelector("footer");
        const settingsNote = document.querySelector(".settings-note");

        function showStatus(message) {
            if (footer) footer.textContent = message;
            if (settingsNote) settingsNote.textContent = message;
        }

        if (
            !darkTheme ||
            !educationMode ||
            !filterStrength ||
            !breakReminder ||
            !searchButton ||
            topicInputs.length === 0
        ) {
            showStatus("Missing HTML controls. Check popup.html IDs.");
            return;
        }

        const controls = [
            darkTheme,
            educationMode,
            filterStrength,
            breakReminder,
            ...topicInputs
        ];

        searchButton.disabled = true;
        controls.forEach(control => {
            control.disabled = true;
        });

        if (!globalThis.chrome?.storage?.local) {
            showStatus("Open this through the installed extension.");
            return;
        }

        function getTopic(input) {
            return input.closest(".topic")
                .querySelector("span")
                .textContent.trim();
        }

        function readSettings() {
            return {
                darkTheme: darkTheme.checked,
                educationMode: educationMode.checked,
                filterStrength: filterStrength.value,
                breakReminder: breakReminder.value,
                topics: topicInputs
                    .filter(input => input.checked)
                    .map(getTopic)
            };
        }

        function applySettings(settings) {
            darkTheme.checked = settings.darkTheme === true;
            educationMode.checked = settings.educationMode === true;
            filterStrength.value = settings.filterStrength;
            breakReminder.value = settings.breakReminder;

            topicInputs.forEach(input => {
                input.checked = settings.topics.includes(getTopic(input));
            });
        }

        try {
            const result = await chrome.storage.local.get("settings");
            const settings = {
                ...defaults,
                ...(result.settings || {})
            };

            if (!Array.isArray(settings.topics)) {
                settings.topics = [...defaults.topics];
            }

            applySettings(settings);
        } catch (error) {
            console.error("Reset loading error:", error);
            showStatus(`Could not load settings: ${error.message}`);
            return;
        }

        let saveQueue = Promise.resolve();

        function saveCurrentSettings() {
            const settings = readSettings();

            // Recover from an earlier failed save, then save in order.
            const operation = saveQueue
                .catch(() => {})
                .then(() => chrome.storage.local.set({ settings }));

            saveQueue = operation;
            return operation;
        }

        controls.forEach(control => {
            control.addEventListener("change", async () => {
                showStatus("Saving...");

                try {
                    await saveCurrentSettings();

                    const mode = educationMode.checked ? "ON" : "OFF";

                    showStatus(
                        `Saved · Education ${mode} · ${filterStrength.value}`
                    );
                } catch (error) {
                    console.error("Reset saving error:", error);
                    showStatus(`Save failed: ${error.message}`);
                }
            });
        });

        searchButton.addEventListener("click", async () => {
            const selectedTopics = readSettings().topics;

            if (selectedTopics.length === 0) {
                showStatus("Select a learning bubble first.");
                return;
            }

            searchButton.disabled = true;

            try {
                // Ensure the new YouTube tab gets the latest settings.
                await saveCurrentSettings();

                const result = await chrome.storage.local.get(
                    "learningSearchIndex"
                );

                const savedIndex = result.learningSearchIndex;

                const index = Number.isSafeInteger(savedIndex) &&
                    savedIndex >= 0
                    ? savedIndex
                    : 0;

                const topic =
                    selectedTopics[index % selectedTopics.length];

                const searches = {
                    Science: "science explained",
                    Technology: "technology explained tutorial",
                    Art: "art tutorial",
                    History: "history documentary explained"
                };

                const url = new URL(
                    "https://www.youtube.com/results"
                );

                url.searchParams.set(
                    "search_query",
                    searches[topic] || `${topic} explained`
                );

                url.searchParams.set("reset_learning", topic);

                await chrome.tabs.create({
                    url: url.href
                });

                await chrome.storage.local.set({
                    learningSearchIndex: index + 1
                });

                showStatus(`Opened a ${topic} learning search.`);
            } catch (error) {
                console.error("Reset search error:", error);
                showStatus(`Could not open search: ${error.message}`);
            } finally {
                searchButton.disabled = false;
            }
        });

        controls.forEach(control => {
            control.disabled = false;
        });

        searchButton.disabled = false;

        showStatus(
            `Ready · Education ${educationMode.checked ? "ON" : "OFF"}`
        );
    }

    function start() {
        initializePopup().catch(error => {
            console.error("Reset popup startup failed:", error);

            const footer = document.querySelector("footer");

            if (footer) {
                footer.textContent = `Startup failed: ${error.message}`;
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, {
            once: true
        });
    } else {
        start();
    }
})();