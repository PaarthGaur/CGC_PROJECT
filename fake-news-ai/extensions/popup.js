const button = document.getElementById("checkBtn")

button.addEventListener("click", async () => {

    const text = document.getElementById("textInput").value

    if (!text) {
        alert("Please enter text")
        return
    }

    try {

        const response = await fetch("http://127.0.0.1:8000/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ text: text })
        })

        const data = await response.json()

        document.getElementById("result").innerHTML =
            "<b>Analysis:</b><br>" + data.analysis

    } catch (error) {

        document.getElementById("result").innerHTML =
            "Error connecting to backend."

        console.error(error)
    }

})