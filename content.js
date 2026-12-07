(() => {
    const topicKeywords = {
        Science: [
            "science", "physics", "chemistry", "biology",
            "space", "astronomy", "experiment", "neuroscience", 
            "geology", "ecology", "genetics", "evolution", "climate",
            "environment", "mathematics", "statistics", "research",
            "scientific method", "laboratory", "scientist",
            "scientific discovery", "scientific theory",
            "scientific experiment", "scientific research", "scientific study",
            "scientific investigation", "scientific observation",
            "scientific analysis", "scientific data", "scientific evidence",
            "scientific principles", "scientific concepts", "scientific knowledge"
        ],
        Technology: [
            "technology", "programming", "coding", "python",
            "javascript", "computer", "engineering",
            "artificial intelligence", "robotics", "cybersecurity",
            "machine learning", "data science", "software", "hardware",
            "electronics", "networking", "cloud computing", "virtual reality",
            "augmented reality", "blockchain", "cryptography",
            "quantum computing", "internet of things", "IT",
            "web development", "mobile app development"
        ],
        Art: [
            "art", "drawing", "painting", "design",
            "sculpture", "illustration", "animation", "photography",
            "graphic design", "digital art", "fine arts", "visual arts",
            "art history", "art techniques", "art styles", "art movements",
            "art theory", "art criticism", "art appreciation",
            "art education", "art tutorials", "art lessons", "art workshops",
            "art exhibitions", "art galleries", "art museums",
            "art collections", "art curation", "art restoration",
            "art conservation", "art analysis", "art interpretation"
        ],
        History: [
            "history", "historical", "ancient", "civilization",
            "archaeology", "medieval", "roman", "world war",    
            "renaissance", "colonial", "revolution", "empire",
            "historical events", "historical figures", "historical periods",
            "historical research", "historical analysis", "historical interpretation",
            "historical documents", "historical artifacts", "historical sites",
            "historical preservation", "historical education", "historical studies",
            "historical knowledge", "historical understanding", "historical context",
            "historical significance", "historical impact", "historical legacy",
            "laws", "politics", "economics", "social movements",
            "cultural history", "military history", "religious history",
            "intellectual history", "environmental history", "gender history",
            "oral history", "public history", "digital history"
        ]
    };

    const learningKeywords = [
        "tutorial", "explained", "lesson", "lecture",
        "learn", "how to", "documentary", "beginner", "beginners"
    ];

    const defaults = {
        educationMode: false,
        filterStrength: "Balanced",
        topics: ["Science", "Technology"]
    };

    const cardSelector = [
        "ytd-rich-item-renderer",
        "ytd-video-renderer",
        "ytd-grid-video-renderer",
        "ytd-compact-video-renderer",
        "yt-lockup-view-model",
        "ytd-reel-item-renderer",
        "ytm-shorts-lockup-view-model",
        "ytd-channel-video-player-renderer"
    ].join(", ");

    const titleSelector = [
        "#video-title",
        "a.yt-lockup-metadata-view-model__title",
        "a.ytLockupMetadataViewModelTitle",
        ".shortsLockupViewModelHostMetadataTitle",
        "h3 a",
        "h3"
    ].join(", ");

    let settings = { ...defaults };
    let ready = false;
    let settingsVersion = 0;

    function normalize(text) {
        return text
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
    }

    function containsKeyword(text, keywords) {
        const normalizedText = ` ${normalize(text)} `;

        return keywords.some(keyword =>
            normalizedText.includes(` ${normalize(keyword)} `)
        );
    }

    function filteringActive() {
        return (
            ready &&
            settings.educationMode &&
            settings.topics.length > 0
        );
    }

    function strictActive() {
        return (
            ready &&
            settings.educationMode &&
            settings.filterStrength === "Strict"
        );
    }

    function shouldKeepVideo(title) {
        const keywords = settings.topics.flatMap(topic =>
            topicKeywords[topic] || []
        );

        const matchesTopic = containsKeyword(title, keywords);
        const educational = containsKeyword(title, learningKeywords);

        switch (settings.filterStrength) {
            case "Gentle":
                return matchesTopic || educational;

            case "Strict":
                return matchesTopic && educational;

            default:
                return matchesTopic;
        }
    }

    function checkCard(card) {
        if (!filteringActive()) {
            card.removeAttribute("data-reset-approved");
            return;
        }

        const videoLink = card.querySelector(
            'a[href*="/watch?"], a[href*="/shorts/"]'
        );

        const titleElement = card.querySelector(titleSelector);

        const title = (
            titleElement?.textContent ||
            titleElement?.getAttribute("title") ||
            ""
        ).trim();

        const isShort = Boolean(
            card.querySelector('a[href*="/shorts/"]')
        );

        const approved = Boolean(
            videoLink &&
            title &&
            !(strictActive() && isShort) &&
            shouldKeepVideo(title)
        );

        // Only change the attribute when its value actually changes.
        if (approved !== card.hasAttribute("data-reset-approved")) {
            card.toggleAttribute("data-reset-approved", approved);
        }
    }

    function clearApprovals() {
        document.querySelectorAll("[data-reset-approved]")
            .forEach(card => {
                card.removeAttribute("data-reset-approved");
            });
    }

    function enforceShortsRule() {
        if (
            strictActive() &&
            /^\/shorts(?:\/|$)/.test(location.pathname)
        ) {
            location.replace("https://www.youtube.com/");
        }
    }

    function filterAllCards() {
        if (!ready) return;

        document.querySelectorAll(cardSelector).forEach(checkCard);
        enforceShortsRule();
    }

    function applySettings(value) {
        settings = {
            ...defaults,
            ...(value || {})
        };

        settings.educationMode = settings.educationMode === true;

        settings.topics = Array.isArray(settings.topics)
            ? settings.topics.filter(topic =>
                Object.prototype.hasOwnProperty.call(topicKeywords, topic)
            )
            : [...defaults.topics];

        ready = true;

        clearApprovals();

        document.documentElement.setAttribute(
            "data-reset-filter",
            filteringActive() ? "on" : "off"
        );

        document.documentElement.setAttribute(
            "data-reset-strict",
            String(strictActive())
        );

        filterAllCards();
    }

    function guardNavigation(event) {
        const target = event.target instanceof Element
            ? event.target
            : null;

        if (!target) return;

        const card = target.closest(cardSelector);

        if (!ready) {
            if (card) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }

            return;
        }

        if (!settings.educationMode) return;

        const link = target.closest("a[href]");
        if (!link) return;

        const url = new URL(link.href, location.href);

        const blockedShort = strictActive() &&
            url.origin === location.origin &&
            /^\/shorts(?:\/|$)/.test(url.pathname);

        if (card && filteringActive()) {
            checkCard(card);
        }

        const blockedCard = card &&
            filteringActive() &&
            !card.hasAttribute("data-reset-approved");

        if (blockedShort || blockedCard) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }

    function startFilter() {
        const observer = new MutationObserver(records => {
            if (!ready) return;

            enforceShortsRule();

            if (!filteringActive()) return;

            const changedCards = new Set();

            function collect(node, includeDescendants) {
                const element = node.nodeType === Node.ELEMENT_NODE
                    ? node
                    : node.parentElement;

                if (!element) return;

                let ancestor = element;

                while (ancestor) {
                    if (ancestor.matches(cardSelector)) {
                        changedCards.add(ancestor);
                    }

                    ancestor = ancestor.parentElement;
                }

                if (includeDescendants) {
                    element.querySelectorAll(cardSelector)
                        .forEach(card => changedCards.add(card));
                }
            }

            records.forEach(record => {
                collect(record.target, false);

                record.addedNodes.forEach(node => {
                    collect(node, true);
                });
            });

            changedCards.forEach(checkCard);
        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ["href", "title", "aria-label"]
        });

        document.addEventListener("yt-navigate-start", clearApprovals);
        document.addEventListener("yt-navigate-finish", filterAllCards);
        document.addEventListener("yt-page-data-updated", filterAllCards);
        window.addEventListener("popstate", filterAllCards);

        document.addEventListener("click", guardNavigation, true);
        document.addEventListener("auxclick", guardNavigation, true);

        chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== "local" || !changes.settings) return;

            settingsVersion++;
            applySettings(changes.settings.newValue);
        });

        const initialVersion = settingsVersion;

        chrome.storage.local.get("settings")
            .then(result => {
                if (settingsVersion === initialVersion) {
                    applySettings(result.settings);
                }
            })
            .catch(error => {
                console.error("Reset could not load settings:", error);

                if (settingsVersion === initialVersion) {
                    applySettings({ educationMode: false });
                }
            });
    }

    // Support early document_start injection.
    if (document.documentElement) {
        startFilter();
    } else {
        const startupObserver = new MutationObserver(() => {
            if (!document.documentElement) return;

            startupObserver.disconnect();
            startFilter();
        });

        startupObserver.observe(document, {
            childList: true
        });
    }
})();