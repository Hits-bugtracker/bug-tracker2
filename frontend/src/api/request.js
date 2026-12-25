import { API_URL } from './config.js'
import { loadUser, saveUser } from '../auth/session.js'

function handleUnauthorized(response, token) {
    if (response.status === 401 && token && token === loadUser()?.token) {
        saveUser(null)
        window.location.href = '/login'
    }
}

async function readErrorMessage(response) {
    if (response.status >= 500) {
        return 'Ошибка сервера, попробуйте позже'
    }

    const text = await response.text()
    if (!text && response.status === 403) {
        return 'У вашей учётной записи нет прав на это действие'
    }

    try {
        const data = JSON.parse(text)

        if (typeof data === 'string') {
            return data
        }
        if (data?.errors) {
            return Object.values(data.errors).flat()[0]
        }
        return data?.title || text
    } catch {
        return text || 'Не удалось выполнить запрос'
    }
}

export async function request(path, options = {}) {
    let response

    const headers = {}
    if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json'
    }
    const token = loadUser()?.token
    if (token) {
        headers.Authorization = `Bearer ${token}`
    }

    try {
        response = await fetch(`${API_URL}${path}`, {
            ...options,
            headers,
        })
    } catch {
        throw new Error('Не удалось связаться с сервером')
    }

    if (!response.ok) {
        handleUnauthorized(response, token)
        const error = new Error(await readErrorMessage(response))
        error.status = response.status
        throw error
    }

    if (response.status === 204) {
        return null
    }

    return response.json()
}

export async function downloadFile(path, fileName) {
    const token = loadUser()?.token
    let response

    try {
        response = await fetch(`${API_URL}${path}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
    } catch {
        throw new Error('Не удалось связаться с сервером')
    }

    if (!response.ok) {
        handleUnauthorized(response, token)
        throw new Error(await readErrorMessage(response))
    }

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    URL.revokeObjectURL(url)
}