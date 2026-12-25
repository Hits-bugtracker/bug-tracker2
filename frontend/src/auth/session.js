const STORAGE_KEY = 'bugtracker-user'

export function loadUser() {
    try {
        const saved = sessionStorage.getItem(STORAGE_KEY)
        return saved ? JSON.parse(saved) : null
    } catch {
        return null
    }
}

export function saveUser(user) {
    try {
        if (user) {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user))
        } else {
            sessionStorage.removeItem(STORAGE_KEY)
        }
    } catch {
    }
}
