async function callBackend(text) {

    try {

        const response = await fetch("http://127.0.0.1:8000/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ text: text })
        })

        if (!response.ok) {

            const errorText = await response.text()

            document.getElementById("result").innerHTML =
                "<b>Backend error:</b><br>Status " + response.status + "<br>" + errorText

            return
        }

        const data = await response.json()

        const analysisText = (data.analysis || "No explanation available.").toString()

        const parts = analysisText.split(/(?<=[.!?])\s+(?=[A-Z])/)
        let html = "<b>Analysis:</b><br>"
        for (const p of parts) {
            const trimmed = p.trim()
            if (trimmed) {
                html += "• " + trimmed + "<br>"
            }
        }

        document.getElementById("result").innerHTML = html

    } catch (error) {

        document.getElementById("result").innerHTML =
            "Error connecting to backend."

        console.error(error)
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