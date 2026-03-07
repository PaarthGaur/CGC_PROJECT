console.log("AI Misinformation Detector content script loaded");

// Only run logic on Twitter / X pages
(() => {
    const host = window.location.hostname || "";
    if (!host.includes("twitter.com") && !host.includes("x.com")) {
        return;
    }

    function getMainTweetText() {
        try {
            // Try to grab the main visible tweet on the page
            const articles = document.querySelectorAll("article[role='article']");
            if (!articles || articles.length === 0) return null;

            let text = null;

            for (const article of articles) {
                const textContainer = article.querySelector("[data-testid='tweetText']");
                if (!textContainer) {
                    continue;
                }

                const candidate = Array.from(textContainer.querySelectorAll("span"))
                    .map((span) => span.innerText)
                    .join(" ")
                    .trim();

                if (candidate) {
                    text = candidate;
                    break;
                }
            }

            return text;
        } catch (e) {
            console.error("Error extracting main tweet text:", e);
            return null;
        }
    }

    async function analyzeInPanel(text, resultEl) {
        if (!resultEl) {
            return;
        }

        resultEl.textContent = "Analyzing this post with your AI model...";

        try {
            const response = await fetch("http://127.0.0.1:8000/verify", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ text }),
            });

            if (!response.ok) {
                const errorText = await response.text();
                resultEl.innerHTML =
                    "<b>Backend error:</b><br>Status " +
                    response.status +
                    "<br>" +
                    errorText;
                return;
            }

            const data = await response.json();
            const analysis = (data.analysis || "No explanation available.").toString();

            // Split analysis into readable bullet lines
            const parts = analysis.split(/(?<=[.!?])\s+(?=[A-Z])/);
            let html = "<b>AI Analysis:</b><br>";
            for (const p of parts) {
                const trimmed = p.trim();
                if (trimmed) {
                    html += "• " + trimmed + "<br>";
                }
            }

            resultEl.innerHTML = html;
        } catch (e) {
            console.error("Error calling /verify:", e);
            resultEl.textContent =
                "Could not reach the AI backend at http://127.0.0.1:8000/verify. Make sure it is running.";
        }
    }

    function createOrShowPanel() {
        let overlay = document.getElementById("ai-misinfo-overlay");
        let panel = document.getElementById("ai-misinfo-panel");

        const body = document.body;

        const openPanel = () => {
            const textBox = document.getElementById("ai-misinfo-post-text");
            const resultBox = document.getElementById("ai-misinfo-result");

            const tweetText = getMainTweetText();

            if (tweetText && textBox && resultBox) {
                textBox.textContent = tweetText;
                resultBox.textContent = "";
                // Automatically run analysis when panel opens
                analyzeInPanel(tweetText, resultBox);
            } else if (resultBox) {
                resultBox.textContent = "Could not detect the main post text on this page.";
            }

            body.style.overflow = "hidden";

            overlay.style.display = "flex";
            // allow styles to apply, then animate
            requestAnimationFrame(() => {
                overlay.style.opacity = "1";
                panel.style.transform = "translateX(0)";
            });
        };

        const closePanel = () => {
            overlay.style.opacity = "0";
            panel.style.transform = "translateX(100%)";

            const onTransitionEnd = () => {
                overlay.style.display = "none";
                body.style.overflow = "";
                panel.removeEventListener("transitionend", onTransitionEnd);
            };

            panel.addEventListener("transitionend", onTransitionEnd);
        };

        if (!overlay || !panel) {
            // Create full-screen overlay
            overlay = document.createElement("div");
            overlay.id = "ai-misinfo-overlay";
            overlay.style.position = "fixed";
            overlay.style.top = "0";
            overlay.style.left = "0";
            overlay.style.width = "100vw";
            overlay.style.height = "100vh";
            overlay.style.backgroundColor = "rgba(0,0,0,0.4)";
            overlay.style.display = "none";
            overlay.style.justifyContent = "flex-end";
            overlay.style.alignItems = "stretch";
            overlay.style.zIndex = "99998";
            overlay.style.opacity = "0";
            overlay.style.transition = "opacity 0.3s ease";

            // Panel that slides in from the right
            panel = document.createElement("div");
            panel.id = "ai-misinfo-panel";
            panel.style.width = "360px";
            panel.style.maxWidth = "100%";
            panel.style.height = "100%";
            panel.style.backgroundColor = "rgba(15, 20, 25, 0.98)";
            panel.style.borderLeft = "1px solid #536471";
            panel.style.boxShadow = "-4px 0 12px rgba(0,0,0,0.5)";
            panel.style.color = "white";
            panel.style.display = "flex";
            panel.style.flexDirection = "column";
            panel.style.fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
            panel.style.transform = "translateX(100%)";
            panel.style.transition = "transform 0.3s ease";

            const header = document.createElement("div");
            header.style.display = "flex";
            header.style.justifyContent = "space-between";
            header.style.alignItems = "center";
            header.style.padding = "12px 12px 8px 12px";

            const title = document.createElement("div");
            title.textContent = "AI Misinformation Detector";
            title.style.fontWeight = "600";
            title.style.fontSize = "14px";

            const closeBtn = document.createElement("button");
            closeBtn.textContent = "×";
            closeBtn.style.border = "none";
            closeBtn.style.background = "transparent";
            closeBtn.style.color = "#8899a6";
            closeBtn.style.cursor = "pointer";
            closeBtn.style.fontSize = "18px";
            closeBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                closePanel();
            });

            header.appendChild(title);
            header.appendChild(closeBtn);

            const contentWrapper = document.createElement("div");
            contentWrapper.style.flex = "1";
            contentWrapper.style.display = "flex";
            contentWrapper.style.flexDirection = "column";
            contentWrapper.style.padding = "0 12px 12px 12px";

            const textLabel = document.createElement("div");
            textLabel.textContent = "Post text:";
            textLabel.style.fontSize = "12px";
            textLabel.style.color = "#8899a6";
            textLabel.style.marginBottom = "4px";

            const textBox = document.createElement("div");
            textBox.id = "ai-misinfo-post-text";
            textBox.style.fontSize = "13px";
            textBox.style.border = "1px solid #38444d";
            textBox.style.borderRadius = "8px";
            textBox.style.padding = "8px";
            textBox.style.maxHeight = "140px";
            textBox.style.overflowY = "auto";
            textBox.style.marginBottom = "8px";
            textBox.style.whiteSpace = "pre-wrap";

            const analyzeBtn = document.createElement("button");
            analyzeBtn.id = "ai-misinfo-analyze-btn";
            analyzeBtn.textContent = "Analyze";
            analyzeBtn.style.alignSelf = "flex-start";
            analyzeBtn.style.padding = "6px 14px";
            analyzeBtn.style.borderRadius = "999px";
            analyzeBtn.style.border = "none";
            analyzeBtn.style.backgroundColor = "#1d9bf0";
            analyzeBtn.style.color = "white";
            analyzeBtn.style.fontSize = "13px";
            analyzeBtn.style.cursor = "pointer";
            analyzeBtn.style.marginBottom = "8px";

            const resultBox = document.createElement("div");
            resultBox.id = "ai-misinfo-result";
            resultBox.style.fontSize = "13px";
            resultBox.style.borderTop = "1px solid #38444d";
            resultBox.style.paddingTop = "8px";
            resultBox.style.marginTop = "4px";
            resultBox.style.maxHeight = "180px";
            resultBox.style.overflowY = "auto";

            contentWrapper.appendChild(textLabel);
            contentWrapper.appendChild(textBox);
            contentWrapper.appendChild(analyzeBtn);
            contentWrapper.appendChild(resultBox);

            panel.appendChild(header);
            panel.appendChild(contentWrapper);

            overlay.appendChild(panel);
            document.body.appendChild(overlay);

            // Clicking on dimmed area closes the panel
            overlay.addEventListener("click", (e) => {
                if (e.target === overlay) {
                    closePanel();
                }
            });

            analyzeBtn.addEventListener("click", () => {
                const text = textBox.textContent || "";
                if (!text.trim()) {
                    resultBox.textContent = "No post text detected to analyze.";
                    return;
                }
                analyzeInPanel(text, resultBox);
            });
        }

        // If overlay is hidden, open it; otherwise close it
        if (overlay.style.display === "none" || overlay.style.display === "") {
            openPanel();
        } else {
            closePanel();
        }
    }

    function createFloatingButton() {
        if (document.getElementById("ai-misinfo-fab")) {
            return;
        }

        const btn = document.createElement("button");
        btn.id = "ai-misinfo-fab";
        btn.style.position = "fixed";
        btn.style.right = "20px";
        btn.style.top = "20px";
        btn.style.width = "44px";
        btn.style.height = "44px";
        btn.style.borderRadius = "50%";
        btn.style.border = "none";
        btn.style.backgroundColor = "rgba(15, 20, 25, 0.95)";
        btn.style.color = "white";
        btn.style.fontWeight = "600";
        btn.style.fontSize = "14px";
        btn.style.cursor = "pointer";
        btn.style.boxShadow = "0 4px 10px rgba(0,0,0,0.4)";
        btn.style.zIndex = "99999";

        // Simple magnifying-glass icon using inline SVG
        btn.innerHTML =
            '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="11" cy="11" r="6" stroke="#1d9bf0" stroke-width="2"/>' +
            '<line x1="15.5" y1="15.5" x2="20" y2="20" stroke="#1d9bf0" stroke-width="2" stroke-linecap="round"/>' +
            '</svg>';

        btn.addEventListener("mouseover", () => {
            btn.style.backgroundColor = "rgba(29, 155, 240, 0.15)";
        });

        btn.addEventListener("mouseout", () => {
            btn.style.backgroundColor = "rgba(15, 20, 25, 0.95)";
        });

        btn.addEventListener("click", () => {
            createOrShowPanel();
        });

        document.body.appendChild(btn);
    }

    // Listen for messages from the popup asking for the tweet text
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message && message.type === "GET_TWEET_TEXT") {
                const text = getMainTweetText();
                sendResponse({ text });
            }
            return false;
        });
    }

    if (document.readyState === "complete" || document.readyState === "interactive") {
        createFloatingButton();
    } else {
        window.addEventListener("DOMContentLoaded", createFloatingButton);
    }
})();