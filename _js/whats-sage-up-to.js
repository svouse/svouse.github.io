document.addEventListener("DOMContentLoaded", function() {
    const audioList = document.getElementById("audio-list");
    const audioPlayer = document.getElementById("audio-player");
    const audioSource = document.getElementById("audio-source");

    if (audioList) {
        audioList.addEventListener("click", function(e) {
            if (e.target.tagName === "LI") {
                const newSrc = e.target.getAttribute("data-src");
                audioSource.src = newSrc;
                audioPlayer.load();
                audioPlayer.play();
            }
        });
    }

    // Windows: drag by the title bar, close with the x, reopen from the file icons.
    // Nothing is remembered between visits, so new notes are never hidden.
    const windows = Array.from(document.querySelectorAll(".curious-page .retro-box"));
    if (!windows.length) return;

    const tray = document.createElement("div");
    tray.id = "window-tray";
    document.body.appendChild(tray);

    function bringToFront(box) {
        windows.push(windows.splice(windows.indexOf(box), 1)[0]);
        windows.forEach((w, i) => { w.style.zIndex = i + 1; });
    }

    windows.slice().forEach(box => {
        const bar = box.querySelector("h2");
        const title = bar.textContent;

        const closeBtn = document.createElement("button");
        closeBtn.className = "window-close";
        closeBtn.textContent = "×";
        closeBtn.setAttribute("aria-label", "Close " + title);
        box.insertBefore(closeBtn, bar.nextSibling);

        closeBtn.addEventListener("click", () => {
            box.querySelectorAll("audio").forEach(a => a.pause());
            box.hidden = true;

            const reopenBtn = document.createElement("button");
            const icon = document.createElement("img");
            icon.src = "/assets/images/file-icon.png";
            icon.alt = "";
            const label = document.createElement("span");
            label.textContent = title;
            reopenBtn.append(icon, label);
            reopenBtn.setAttribute("aria-label", "Reopen " + title);
            reopenBtn.addEventListener("click", () => {
                reopenBtn.remove();
                box.hidden = false;
                bringToFront(box);
                closeBtn.focus();
            });
            tray.appendChild(reopenBtn);
            reopenBtn.focus();
        });

        box.addEventListener("pointerdown", () => bringToFront(box));

        bar.addEventListener("pointerdown", down => {
            if (down.button !== 0) return;
            const offsetX = down.pageX - box.offsetLeft;
            const offsetY = down.pageY - box.offsetTop;
            bar.setPointerCapture(down.pointerId);

            function move(e) {
                // Keep the title bar on screen so a window can't get lost
                const maxX = window.scrollX + document.documentElement.clientWidth - box.offsetWidth;
                const maxY = window.scrollY + window.innerHeight - bar.offsetHeight;
                box.style.left = Math.max(0, Math.min(maxX, e.pageX - offsetX)) + "px";
                box.style.top = Math.max(0, Math.min(maxY, e.pageY - offsetY)) + "px";
                box.style.right = box.style.bottom = "auto";
            }
            function stop() {
                bar.removeEventListener("pointermove", move);
                bar.removeEventListener("pointerup", stop);
                bar.removeEventListener("pointercancel", stop);
            }
            bar.addEventListener("pointermove", move);
            bar.addEventListener("pointerup", stop);
            bar.addEventListener("pointercancel", stop);
        });
    });
});
