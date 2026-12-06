import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
    getDatabase,
    ref,
    push,
    set,
    update,
    remove,
    onValue,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// =====================================================================
// 1. הגדרות לוגואים ותמונות מערכת
// =====================================================================
const BRANDING_CONFIG = {
    mainEmblemUrl: "",
    headerRightLogo: "",
    headerLeftLogo: ""
};

// =====================================================================
// 2. מערך המשתמשים המורשים במערכת (שם משתמש ייחודי לכל משתמש)
// =====================================================================
const USERS = [
    { id: "u17", username: "ליהדרייאר", password: "דרייארליה", displayName: "ליה", avatar: "" },
    { id: "u18", username: "דודשראל", password: "שראלדוד", displayName: "דוד", avatar: "" },
    { id: "u19", username: "יונתןקליין", password: "קלייןיונתן", displayName: "יונתן", avatar: "" },
    { id: "u20", username: "עמיתסדורי", password: "סדוריעמית", displayName: "עמית", avatar: "" },
    { id: "u21", username: "עדיענבה", password: "ענבהעדי", displayName: "עדי", avatar: "" },
    { id: "u22", username: "יוניכהן", password: "כהןיוני", displayName: "יוני", avatar: "" },
    { id: "u23", username: "עידוחלילוב", password: "חלילובעידו", displayName: "עידו", avatar: "" },
    { id: "u24", username: "אוראלבאבד", password: "באבדאוראל", displayName: "אוראל", avatar: "" },
    { id: "u25", username: "נאוראוחנה", password: "אוחנהנאור", displayName: "נאור", avatar: "" },
    { id: "u26", username: "אריהטלר", password: "טלראריה", displayName: "אריה", avatar: "" },
    { id: "u27", username: "ליאורכפיר", password: "כפירליאור", displayName: "ליאור", avatar: "" },
    { id: "u28", username: "ירדןכהן", password: "כהןירדן", displayName: "ירדן", avatar: "" },
    { id: "u29", username: "נועהבןחמו", password: "בןחמונועה", displayName: "נועה", avatar: "" },
    { id: "u30", username: "יהונתןאבוקרט", password: "אבוקרטיהונתן", displayName: "יהונתן", avatar: "" },
    { id: "u31", username: "אורוקנין", password: "וקניןאור", displayName: "אור", avatar: "" },
    { id: "u32", username: "צחאלמקייס", password: "אלמקייסצח", displayName: "צח", avatar: "" }
    ,    { id: "u33", username: "זוהראוחיון", password: "אוחיוןזוהר", displayName: "זוהר", avatar: "" }

];

// הגדרת שני המנהלים מתוך מערך USERS (לפי id, למשל ["u1", "u4"])
const ADMIN_USER_IDS = ["u17", "u18"];
const ALLOWED_USER_IDS = new Set(USERS.map(u => u.id));

function isAdminUser(user) {
    return Boolean(user && ADMIN_USER_IDS.includes(user.id));
}

// =====================================================================
// 3. חיבור ל-Firebase Realtime Database
// =====================================================================
const firebaseConfig = {
    apiKey: "AIzaSyCF12mpYLiGgRWerX2RCUZftdh09uiQrmQ",
    authDomain: "bomgdudim.firebaseapp.com",
    databaseURL: "https://bomgdudim-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "bomgdudim",
    storageBucket: "bomgdudim.firebasestorage.app",
    messagingSenderId: "458194947873",
    appId: "1:458194947873:web:5d6644d16173c7ffa37860"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const tasksRef = ref(db, "unit_tasks");

let currentUser = null;
let allTasks = [];
let activeTab = "mine";
let currentSort = "deadline";
let editingTaskId = null;
let pendingDeleteTask = null;
let toastTimeoutId = null;

document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    applyBrandingLogos();
    populateAssigneeDropdown();
    restoreSessionIfExists();
});

// ================= Dark / Light Mode =================
function initTheme() {
    const savedTheme = localStorage.getItem("app_theme");
    if (savedTheme === "dark") {
        document.body.classList.add("dark-mode");
    }
    updateThemeIcon();
}

function updateThemeIcon() {
    const isDark = document.body.classList.contains("dark-mode");
    const iconEl = document.getElementById("themeIcon");
    if (!iconEl) return;

    if (isDark) {
        iconEl.innerHTML = `
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
        `;
    } else {
        iconEl.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
    }
}

document.getElementById("themeToggleBtn").addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    const mode = document.body.classList.contains("dark-mode") ? "dark" : "light";
    localStorage.setItem("app_theme", mode);
    updateThemeIcon();
});

// ================= לוגואים ומשתמשים =================
function applyBrandingLogos() {
    if (BRANDING_CONFIG.mainEmblemUrl) {
        const img = document.getElementById("mainEmblemImg");
        if (img) {
            img.src = BRANDING_CONFIG.mainEmblemUrl;
            img.classList.remove("hidden");
        }
        document.getElementById("emblemPlaceholder")?.classList.add("hidden");
    }
    if (BRANDING_CONFIG.headerRightLogo) {
        const img = document.getElementById("headerLogoRight");
        if (img) {
            img.src = BRANDING_CONFIG.headerRightLogo;
            img.classList.remove("hidden");
        }
        document.getElementById("fallbackRight")?.classList.add("hidden");
    }
    if (BRANDING_CONFIG.headerLeftLogo) {
        const img = document.getElementById("headerLogoLeft");
        if (img) {
            img.src = BRANDING_CONFIG.headerLeftLogo;
            img.classList.remove("hidden");
        }
        document.getElementById("fallbackLeft")?.classList.add("hidden");
    }
}

function populateAssigneeDropdown() {
    const select = document.getElementById("taskAssigneeSelect");
    select.innerHTML = `<option value="" disabled selected>בחר/י אחראי/ת לביצוע</option>`;
    USERS.forEach(u => {
        const opt = document.createElement("option");
        opt.value = u.id;
        opt.textContent = u.displayName;
        select.appendChild(opt);
    });
}

// ================= התחברות =================
document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const userVal = document.getElementById("usernameInput").value.trim().toLowerCase();
    const passVal = document.getElementById("passwordInput").value.trim();
    const errorEl = document.getElementById("loginError");

    const foundUser = USERS.find(u => u.username.toLowerCase() === userVal && u.password === passVal);

    if (foundUser) {
        errorEl.classList.add("hidden");
        loginUser(foundUser);
    } else {
        errorEl.classList.remove("hidden");
    }
});

function loginUser(user) {
    currentUser = user;
    localStorage.setItem("logged_user_id", user.id);

    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("dashboardScreen").classList.remove("hidden");
    document.getElementById("logoutBtn").classList.remove("hidden");

    const hour = new Date().getHours();
    let timeGreeting = "בוקר טוב";
    if (hour >= 12 && hour < 17) timeGreeting = "צהריים טובים";
    else if (hour >= 17 && hour < 21) timeGreeting = "ערב טוב";
    else if (hour >= 21 || hour < 5) timeGreeting = "לילה טוב";

    const roleBadge = isAdminUser(user) ? " (מנהל/ת)" : "";
    document.getElementById("greetingTitle").textContent = `${timeGreeting}, ${user.displayName}${roleBadge}`;
    renderUserAvatar();
    initRealtimeTasks();
}

function restoreSessionIfExists() {
    const savedId = localStorage.getItem("logged_user_id");
    if (savedId) {
        const user = USERS.find(u => u.id === savedId);
        if (user) loginUser(user);
    }
}

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("logged_user_id");
    currentUser = null;
    allTasks = [];
    document.getElementById("dashboardScreen").classList.add("hidden");
    document.getElementById("logoutBtn").classList.add("hidden");
    document.getElementById("loginScreen").classList.remove("hidden");
    document.getElementById("passwordInput").value = "";
});

// תמונת פרופיל אישית
document.getElementById("avatarUploadTrigger").addEventListener("click", () => {
    document.getElementById("avatarFileInput").click();
});

document.getElementById("avatarFileInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file || !currentUser) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        localStorage.setItem(`avatar_${currentUser.id}`, event.target.result);
        renderUserAvatar();
    };
    reader.readAsDataURL(file);
});

function renderUserAvatar() {
    const savedAvatar = localStorage.getItem(`avatar_${currentUser.id}`) || currentUser.avatar;
    const imgEl = document.getElementById("userAvatarImg");
    const initialEl = document.getElementById("userAvatarInitial");

    if (savedAvatar) {
        imgEl.src = savedAvatar;
        imgEl.classList.remove("hidden");
        initialEl.classList.add("hidden");
    } else {
        imgEl.classList.add("hidden");
        initialEl.classList.remove("hidden");
        initialEl.textContent = currentUser.displayName.charAt(0);
    }
}

// ================= סינון משימות של המשתמשים במערך =================
function isTaskBelongingToSystemUsers(task) {
    if (!task || typeof task !== "object") return false;
    if (typeof task.description !== "string" || !task.description.trim()) return false;

    const hasValidAssignee = Boolean(task.assigneeId && ALLOWED_USER_IDS.has(task.assigneeId));
    if (!hasValidAssignee) return false;

    if (task.createdBy && !ALLOWED_USER_IDS.has(task.createdBy)) {
        return false;
    }

    return true;
}

// ================= Firebase Realtime Database ומשימות =================
function initRealtimeTasks() {
    onValue(tasksRef, (snapshot) => {
        const data = snapshot.val();
        if (!data || typeof data !== "object") {
            allTasks = [];
        } else {
            allTasks = Object.entries(data)
                .map(([id, task]) => ({ id, ...task }))
                .filter(isTaskBelongingToSystemUsers);

            allTasks.sort((a, b) => {
                const timeA = typeof a.createdAt === "number" ? a.createdAt : 0;
                const timeB = typeof b.createdAt === "number" ? b.createdAt : 0;
                return timeB - timeA;
            });
        }
        renderTasksFeed();
    }, (err) => {
        console.error("שגיאה בקריאת משימות מ-Realtime Database:", err);
    });
}

document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeTab = btn.dataset.tab;
        renderTasksFeed();
    });
});

document.getElementById("sortSelect")?.addEventListener("change", (e) => {
    currentSort = e.target.value;
    renderTasksFeed();
});

function getSortedTasks(list) {
    const copy = [...list];

    if (currentSort === "assignee") {
        return copy.sort((a, b) => {
            const nameA = USERS.find(u => u.id === a.assigneeId)?.displayName || a.assigneeName || "";
            const nameB = USERS.find(u => u.id === b.assigneeId)?.displayName || b.assigneeName || "";
            return nameA.localeCompare(nameB, "he");
        });
    }

    if (currentSort === "newest") {
        return copy;
    }

    return copy.sort((a, b) => {
        const timeA = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
        const timeB = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
        const safeA = Number.isNaN(timeA) ? Number.POSITIVE_INFINITY : timeA;
        const safeB = Number.isNaN(timeB) ? Number.POSITIVE_INFINITY : timeB;
        return safeA - safeB;
    });
}

function isTaskOverdue(deadlineRaw, isArchived) {
    if (!deadlineRaw || isArchived) return false;
    const targetTime = new Date(deadlineRaw).getTime();
    if (Number.isNaN(targetTime)) return false;
    return targetTime < Date.now();
}

function isTaskCreator(task) {
    if (!currentUser || !task) return false;
    if (task.createdBy && task.createdBy === currentUser.id) return true;
    if (task.createdByName && task.createdByName === currentUser.displayName) return true;
    return false;
}

function isTaskAssignee(task) {
    if (!currentUser || !task) return false;
    return task.assigneeId === currentUser.id;
}

// הרשאת העברה לארכיון / החזרה משוטפות: מנהל, יוצר המשימה, או מי שהמשימה הוקצתה אליו
function canCurrentUserArchiveTask(task) {
    if (!currentUser || !task) return false;
    if (isAdminUser(currentUser)) return true;
    return isTaskCreator(task) || isTaskAssignee(task);
}

// הרשאת עריכה / מחיקה: מנהל תמיד יכול; משתמש רגיל רק אם הוא יצר את המשימה
function canCurrentUserManageTask(task) {
    if (!currentUser || !task) return false;
    if (isAdminUser(currentUser)) return true;
    return isTaskCreator(task);
}

// הרשאת צפייה למשתמש רגיל: רק משימות שלו (מוקצות אליו) או משימות שיצר
function canCurrentUserViewTask(task) {
    if (!currentUser || !task) return false;
    if (!isTaskBelongingToSystemUsers(task)) return false;
    if (isAdminUser(currentUser)) return true;
    return isTaskAssignee(task) || isTaskCreator(task);
}

function getCreatorLabel(task) {
    if (task.createdBy) {
        const found = USERS.find(u => u.id === task.createdBy);
        if (found) return found.displayName;
    }
    if (task.createdByName) return task.createdByName;
    return "לא צוין";
}

function renderTasksFeed() {
    if (!currentUser) return;
    const container = document.getElementById("tasksContainer");
    container.innerHTML = "";

    const visiblePool = allTasks.filter(canCurrentUserViewTask);

    const filtered = visiblePool.filter(task => {
        if (activeTab === "archive") return task.archived === true;
        if (activeTab === "mine") return !task.archived && isTaskAssignee(task);
        return !task.archived;
    });

    const sorted = getSortedTasks(filtered);

    if (sorted.length === 0) {
        const emptyMessages = {
            mine: "אין לך משימות פתוחות כרגע.",
            active: isAdminUser(currentUser) ? "אין משימות שוטפות בצוות." : "אין לך משימות שוטפות או משימות שיצרת.",
            archive: "ארכיון המשימות ריק."
        };
        container.innerHTML = `<div class="empty-state">${emptyMessages[activeTab]}</div>`;
        return;
    }

    sorted.forEach(task => {
        const assigneeObj = USERS.find(u => u.id === task.assigneeId);
        const assigneeName = assigneeObj ? assigneeObj.displayName : (task.assigneeName || "");
        const formattedDate = formatDeadline(task.deadline);
        const overdue = isTaskOverdue(task.deadline, task.archived);
        const creatorName = getCreatorLabel(task);
        const canArchive = canCurrentUserArchiveTask(task);
        const canManage = canCurrentUserManageTask(task);

        const card = document.createElement("article");
        card.className = `task-card-outer ${overdue ? "overdue" : ""}`;

        card.innerHTML = `
            <div class="task-card-header">
                <div class="assignee-chip">
                    <span class="assignee-dot">${escapeHTML(assigneeName.charAt(0))}</span>
                    <span>${escapeHTML(assigneeName)}</span>
                </div>
                ${formattedDate ? `<span class="deadline-tag">${overdue ? "עבר התג\"ב: " : 'תג"ב: '}${escapeHTML(formattedDate)}</span>` : ""}
            </div>

            <div class="task-card-inner">
                <h4 class="task-title-text">${escapeHTML(task.description)}</h4>
                ${task.notes ? `<p class="task-notes-text">${escapeHTML(task.notes)}</p>` : ""}
                <span class="task-creator-indicator">נוצר על ידי: ${escapeHTML(creatorName)}</span>
                
                <div class="task-card-actions">
                    ${canArchive && !task.archived
                        ? `<button class="action-pill-btn complete-btn" type="button">סיום והעברה לארכיון</button>`
                        : ""
                    }
                    ${canArchive && task.archived
                        ? `<button class="action-pill-btn secondary restore-btn" type="button">החזר לשוטפות</button>`
                        : ""
                    }
                    <div class="actions-right-group">
                        ${canManage ? `<button class="action-pill-btn secondary edit-btn" type="button">עריכה</button>` : ""}
                        ${canManage ? `<button class="action-pill-btn secondary delete-danger delete-btn" type="button">מחיקה</button>` : ""}
                    </div>
                </div>
            </div>
        `;

        card.querySelector(".complete-btn")?.addEventListener("click", () => toggleArchiveTask(task, true));
        card.querySelector(".restore-btn")?.addEventListener("click", () => toggleArchiveTask(task, false));
        card.querySelector(".edit-btn")?.addEventListener("click", () => openEditModal(task));
        card.querySelector(".delete-btn")?.addEventListener("click", () => openDeleteConfirm(task));

        container.appendChild(card);
    });
}

async function toggleArchiveTask(task, archiveState) {
    if (!canCurrentUserArchiveTask(task)) return;
    try {
        await update(ref(db, `unit_tasks/${task.id}`), { archived: archiveState });
    } catch (e) {
        console.error("שגיאה בעדכון משימה:", e);
    }
}

// ================= פופ-אפ אישור לפני מחיקה =================
const deleteConfirmOverlay = document.getElementById("deleteConfirmOverlay");

function openDeleteConfirm(task) {
    if (!canCurrentUserManageTask(task)) return;
    pendingDeleteTask = task;
    document.getElementById("deleteTargetName").textContent = task.description || "משימה";
    deleteConfirmOverlay.classList.remove("hidden");
}

function closeDeleteConfirm() {
    pendingDeleteTask = null;
    deleteConfirmOverlay.classList.add("hidden");
}

document.getElementById("cancelDeleteBtn")?.addEventListener("click", closeDeleteConfirm);

deleteConfirmOverlay?.addEventListener("click", (e) => {
    if (e.target === deleteConfirmOverlay) closeDeleteConfirm();
});

document.getElementById("confirmDeleteBtn")?.addEventListener("click", async () => {
    if (!pendingDeleteTask || !canCurrentUserManageTask(pendingDeleteTask)) return;
    const taskId = pendingDeleteTask.id;
    closeDeleteConfirm();

    try {
        await remove(ref(db, `unit_tasks/${taskId}`));
        showSuccessPopup("המשימה נמחקה");
    } catch (e) {
        console.error("שגיאה במחיקת משימה:", e);
    }
});

// ================= מודאל הוספה / עריכת משימה ופופ-אפ אישור =================
const modalOverlay = document.getElementById("taskModalOverlay");
const taskFormEl = document.getElementById("newTaskForm");

function openCreateModal() {
    editingTaskId = null;
    const titleEl = document.getElementById("modalTitle");
    const submitBtn = document.getElementById("submitTaskBtn");
    if (titleEl) titleEl.textContent = "הוספת משימה חדשה";
    if (submitBtn) submitBtn.textContent = "העלאת אירוע";

    taskFormEl.reset();
    const deadlineInput = document.getElementById("taskDeadlineInput");
    deadlineInput.type = "text";
    document.getElementById("taskAssigneeSelect").value = currentUser.id;
    modalOverlay.classList.remove("hidden");
}

function openEditModal(task) {
    if (!canCurrentUserManageTask(task)) return;

    editingTaskId = task.id;
    const titleEl = document.getElementById("modalTitle");
    const submitBtn = document.getElementById("submitTaskBtn");
    if (titleEl) titleEl.textContent = "עריכת משימה";
    if (submitBtn) submitBtn.textContent = "שמירת שינויים";

    document.getElementById("taskDescInput").value = task.description || "";
    const deadlineInput = document.getElementById("taskDeadlineInput");
    deadlineInput.value = task.deadline || "";
    deadlineInput.type = task.deadline && task.deadline.includes("T") ? "datetime-local" : "text";
    document.getElementById("taskAssigneeSelect").value = task.assigneeId || currentUser.id;
    document.getElementById("taskNotesInput").value = task.notes || "";

    modalOverlay.classList.remove("hidden");
}

function closeTaskModal() {
    editingTaskId = null;
    modalOverlay.classList.add("hidden");
}

document.getElementById("openModalBtn").addEventListener("click", openCreateModal);
document.getElementById("closeModalBtn").addEventListener("click", closeTaskModal);

modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeTaskModal();
});

function showSuccessPopup(message = "משימה חדשה הועלתה בהצלחה") {
    const toast = document.getElementById("successToast");
    const textEl = document.getElementById("successToastText");
    if (!toast || !textEl) return;

    textEl.textContent = message;
    toast.classList.remove("hidden");

    requestAnimationFrame(() => {
        toast.classList.add("show");
    });

    clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.classList.add("hidden"), 200);
    }, 2800);
}

taskFormEl.addEventListener("submit", async (e) => {
    e.preventDefault();

    const desc = document.getElementById("taskDescInput").value.trim();
    const deadline = document.getElementById("taskDeadlineInput").value.trim();
    const assigneeId = document.getElementById("taskAssigneeSelect").value;
    const notes = document.getElementById("taskNotesInput").value.trim();
    const assigneeObj = USERS.find(u => u.id === assigneeId);

    if (!desc || !assigneeObj) return;

    if (editingTaskId) {
        const existing = allTasks.find(t => t.id === editingTaskId);
        if (!existing || !canCurrentUserManageTask(existing)) return;

        try {
            await update(ref(db, `unit_tasks/${existing.id}`), {
                description: desc,
                deadline: deadline,
                assigneeId: assigneeObj.id,
                assigneeName: assigneeObj.displayName,
                notes: notes
            });

            closeTaskModal();
            showSuccessPopup("המשימה עודכנה בהצלחה");
        } catch (err) {
            console.error("שגיאה בעדכון משימה:", err);
            alert("לא ניתן לעדכן כרגע – בדקי את החיבור ל-Realtime Database.");
        }
        return;
    }

    try {
        const newTaskRef = push(tasksRef);
        await set(newTaskRef, {
            description: desc,
            deadline: deadline,
            assigneeId: assigneeObj.id,
            assigneeName: assigneeObj.displayName,
            notes: notes,
            archived: false,
            createdBy: currentUser.id,
            createdByName: currentUser.displayName,
            createdAt: serverTimestamp()
        });

        e.target.reset();
        closeTaskModal();
        showSuccessPopup("משימה חדשה הועלתה בהצלחה");
    } catch (err) {
        console.error("שגיאה בהעלאת משימה:", err);
        alert("לא ניתן לשמור כרגע – בדקי את חוקי הגישה ב-Realtime Database.");
    }
});

// פונקציות עזר
function formatDeadline(raw) {
    if (!raw) return "";
    if (raw.includes("T")) {
        const [datePart, timePart] = raw.split("T");
        const [, m, d] = datePart.split("-");
        return `${d}.${m} | ${timePart}`;
    }
    return raw;
}

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
}