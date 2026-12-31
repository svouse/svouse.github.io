document.addEventListener("DOMContentLoaded", function() {
    // Entries live in _data/inanities.json and are embedded in the page by Jekyll
    const dailyEntries = JSON.parse(document.getElementById("inanity-data").textContent);

    let currentIndex = dailyEntries.length - 1; // Start at the most recent entry

    function loadDailyContent(index) {
        const entry = dailyEntries[index];

        document.body.style.backgroundImage = `url(${entry.image})`;
        document.getElementById("inane-text").innerText = entry.text;
    }

    loadDailyContent(currentIndex); // Load most recent entry on page load

    document.getElementById("prev-btn").addEventListener("click", () => {
        currentIndex = (currentIndex - 1 + dailyEntries.length) % dailyEntries.length; // Loop backward
        loadDailyContent(currentIndex);
    });

    document.getElementById("next-btn").addEventListener("click", () => {
        currentIndex = (currentIndex + 1) % dailyEntries.length; // Loop forward
        loadDailyContent(currentIndex);
    });

    document.getElementById("back-btn").addEventListener("click", () => {
        window.location.href = "/"; // Change this to the correct main page
    });
});

