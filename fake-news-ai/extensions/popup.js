async function callBackend(text) {
    const resultEl = document.getElementById("result")
    const btn = document.getElementById("checkBtn")

    try {
        if (btn) {
            btn.classList.add("loading")
            btn.disabled = true
        }

        const response = await fetch("http://127.0.0.1:8000/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: text })
        })

        if (!response.ok) {
            const errorText = await response.text()
            resultEl.innerHTML = '<div class="result-error">Backend error: Status ' + response.status + "</div>"
            return
        }

        const data = await response.json()
        const analysisText = (data.analysis || "No explanation available.").toString()

        if (typeof window.renderResult === "function") {
            window.renderResult(analysisText)
        } else {
            resultEl.innerHTML = "<b>Analysis:</b><br>" + analysisText.replace(/\n/g, "<br>")
        }
    } catch (error) {
        resultEl.innerHTML = '<div class="result-error">Error connecting to backend.</div>'
        console.error(error)
    } finally {
        if (btn) {
            btn.classList.remove("loading")
            btn.disabled = false
        }
    }
}

function autofillFromTwitter() {

    const textarea = document.getElementById("textInput")

    if (typeof chrome === "undefined" || !chrome.tabs) {
        return
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {

        const tab = tabs && tabs[0]

        if (!tab || !tab.url) {
            return
        }

        if (!tab.url.includes("twitter.com") && !tab.url.includes("x.com")) {
            return
        }

        chrome.tabs.sendMessage(
            tab.id,
            { type: "GET_TWEET_TEXT" },
            (response) => {

                if (chrome.runtime.lastError) {
                    console.error("Error talking to content script:", chrome.runtime.lastError.message)
                    return
                }

                if (response && response.text) {
                    textarea.value = response.text
                }
            }
        )
    })
}

document.addEventListener("DOMContentLoaded", () => {

    const button = document.getElementById("checkBtn")
    const textarea = document.getElementById("textInput")

    // Try to auto-fill from the current Twitter/X post
    autofillFromTwitter()

    button.addEventListener("click", async () => {

        const text = textarea.value

        if (!text) {
            alert("Please enter text or open a tweet.")
            return
        }

        await callBackend(text)
    })
})