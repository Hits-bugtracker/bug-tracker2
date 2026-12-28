import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getSoftwareList } from '../api/software.js'
import { createTicket, getTicket, updateTicket, uploadAttachment } from '../api/tickets.js'
import { useAuth } from '../auth/useAuth.js'

const priorityLabels = {
    High: 'Высокий',
    Medium: 'Средний',
    Low: 'Низкий',
}

const emptyForm = { softwareId: '', priority: 'Medium', title: '', description: '', stepsToReproduce: '' }

const allowedExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.txt', '.log', '.json', '.pdf', '.zip']
const maxFileSize = 10 * 1024 * 1024

function getFileError(file) {
    const dotIndex = file.name.lastIndexOf('.')
    const extension = dotIndex === -1 ? '' : file.name.slice(dotIndex).toLowerCase()

    if (!allowedExtensions.includes(extension)) {
        return `Файл «${file.name}» не подходит: разрешены ${allowedExtensions.join(', ')}`
    }
    if (file.size > maxFileSize) {
        return `Файл «${file.name}» больше 10 МБ`
    }
    return ''
}

function formatSize(bytes) {
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} КБ` : `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}

export default function TicketFormPage() {
    const navigate = useNavigate()
    const { ticketId: editId } = useParams()
    const isEdit = Boolean(editId)
    const { user } = useAuth()
    const fileInputRef = useRef(null)

    const [softwareList, setSoftwareList] = useState([])
    const [softwareStatus, setSoftwareStatus] = useState('loading')
    const [reloadKey, setReloadKey] = useState(0)

    const [form, setForm] = useState(emptyForm)
    const [files, setFiles] = useState([])
    const [fileError, setFileError] = useState('')
    const [isDragging, setIsDragging] = useState(false)
    const [errors, setErrors] = useState({})
    const [formError, setFormError] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [createdId, setCreatedId] = useState(null)

    useEffect(() => {
        let ignore = false

        if (isEdit) {
            getTicket(editId)
                .then((ticket) => {
                    if (ignore) {
                        return
                    }
                    if (ticket.createdById !== user.id || ticket.status !== 'New') {
                        setSoftwareStatus('forbidden')
                        return
                    }
                    setSoftwareList([{ id: ticket.softwareId, name: ticket.softwareName }])
                    setForm({
                        softwareId: String(ticket.softwareId),
                        priority: ticket.priority,
                        title: ticket.title,
                        description: ticket.description,
                        stepsToReproduce: ticket.stepsToReproduce || '',
                    })
                    setSoftwareStatus('ready')
                })
                .catch((error) => {
                    if (!ignore) {
                        setSoftwareStatus(error.status === 404 || error.status === 400 ? 'forbidden' : 'error')
                    }
                })
        } else {
            getSoftwareList()
                .then((items) => {
                    if (ignore) {
                        return
                    }
                    setSoftwareList(items)
                    setSoftwareStatus('ready')
                })
                .catch(() => {
                    if (!ignore) {
                        setSoftwareStatus('error')
                    }
                })
        }

        return () => {
            ignore = true
        }
    }, [isEdit, editId, user.id, reloadKey])

    function retryLoad() {
        setSoftwareStatus('loading')
        setReloadKey(reloadKey + 1)
    }

    function changeField(event) {
        const { name, value } = event.target
        setForm({ ...form, [name]: value })

        if (errors[name] && value.trim()) {
            setErrors({ ...errors, [name]: '' })
        }
    }

    function addFiles(fileList) {
        const added = []
        let message = ''

        for (const file of fileList) {
            const error = getFileError(file)
            if (error) {
                message = error
            } else {
                added.push(file)
            }
        }

        setFileError(message)
        setFiles([...files, ...added])
    }

    function chooseFiles(event) {
        addFiles(Array.from(event.target.files))
        event.target.value = ''
    }

    function dropFiles(event) {
        event.preventDefault()
        setIsDragging(false)
        addFiles(Array.from(event.dataTransfer.files))
    }

    function removeFile(index) {
        setFiles(files.filter((_, fileIndex) => fileIndex !== index))
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setFileError('')

        const values = {
            softwareId: Number(form.softwareId),
            priority: form.priority,
            title: form.title.trim(),
            description: form.description.trim(),
            stepsToReproduce: form.stepsToReproduce.trim(),
        }

        if (createdId === null) {
            const nextErrors = {}

            if (!form.softwareId) {
                nextErrors.softwareId = 'Выберите ПО'
            }
            if (!values.title) {
                nextErrors.title = 'Введите название тикета'
            }
            if (!values.description) {
                nextErrors.description = 'Опишите проблему'
            }

            setErrors(nextErrors)

            if (Object.keys(nextErrors).length > 0) {
                return
            }
        }

        setFormError('')
        setIsSaving(true)

        if (isEdit) {
            try {
                await updateTicket(editId, {
                    title: values.title,
                    description: values.description,
                    stepsToReproduce: values.stepsToReproduce,
                    priority: values.priority,
                })
                navigate(`/tickets/${editId}`)
            } catch (error) {
                setFormError(error.message)
                setIsSaving(false)
            }
            return
        }

        try {
            let ticketId = createdId

            if (ticketId === null) {
                const ticket = await createTicket(values)
                ticketId = ticket.id
                setCreatedId(ticketId)
            }

            const failedFiles = []
            for (const file of files) {
                try {
                    await uploadAttachment(ticketId, file)
                } catch {
                    failedFiles.push(file)
                }
            }

            if (failedFiles.length > 0) {
                setFiles(failedFiles)
                setFormError('Тикет создан, но не все файлы загрузились. Нажмите «Создать тикет», чтобы повторить, или «Отмена», чтобы пропустить')
                setIsSaving(false)
                return
            }

            navigate('/tickets')
        } catch (error) {
            setFormError(error.message)
            setIsSaving(false)
        }
    }

    return (
        <>
            <h1>{isEdit ? `Редактирование тикета BUG-${String(editId).padStart(2, '0')}` : 'Новый тикет'}</h1>

            {softwareStatus === 'loading' && (
                <div className="software-empty">
                    <p>Загрузка…</p>
                </div>
            )}

            {softwareStatus === 'forbidden' && (
                <div className="software-empty">
                    <p>Редактировать этот тикет нельзя</p>
                    <p>Тикет можно редактировать только автору и только пока он в статусе «Новый»</p>
                </div>
            )}

            {softwareStatus === 'error' && (
                <div className="software-empty">
                    <p>{isEdit ? 'Не удалось загрузить тикет' : 'Не удалось загрузить список ПО'}</p>
                    <button type="button" className="plan-button" onClick={retryLoad}>
                        Повторить
                    </button>
                </div>
            )}

            {softwareStatus === 'ready' && softwareList.length === 0 && (
                <div className="software-empty">
                    <p>Нет доступного ПО</p>
                    <p>Тикет создаётся для ПО, в котором вы участвуете. Попросите тимлида добавить вас в ПО</p>
                </div>
            )}

            {softwareStatus === 'ready' && softwareList.length > 0 && (
                <form className="ticket-form" onSubmit={handleSubmit} noValidate>
                    <fieldset className="ticket-form-fields" disabled={createdId !== null || isSaving}>
                        <div className="ticket-form-row">
                            <div className="plan-field">
                                <label htmlFor="ticket-software">ПО</label>
                                <select
                                    id="ticket-software"
                                    name="softwareId"
                                    value={form.softwareId}
                                    onChange={changeField}
                                    disabled={isEdit}
                                    aria-invalid={Boolean(errors.softwareId)}
                                >
                                    <option value="">Выберите ПО</option>
                                    {softwareList.map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {item.name}
                                        </option>
                                    ))}
                                </select>
                                {errors.softwareId && <p className="plan-error">{errors.softwareId}</p>}
                            </div>

                            <div className="plan-field">
                                <label htmlFor="ticket-priority">Приоритет</label>
                                <select id="ticket-priority" name="priority" value={form.priority} onChange={changeField}>
                                    {Object.entries(priorityLabels).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="plan-field">
                            <label htmlFor="ticket-title">Название</label>
                            <input
                                id="ticket-title"
                                name="title"
                                type="text"
                                maxLength={200}
                                value={form.title}
                                onChange={changeField}
                                aria-invalid={Boolean(errors.title)}
                            />
                            {errors.title && <p className="plan-error">{errors.title}</p>}
                        </div>

                        <div className="plan-field">
                            <label htmlFor="ticket-description">Описание проблемы</label>
                            <textarea
                                id="ticket-description"
                                name="description"
                                placeholder="Что произошло и что ожидалось"
                                rows={4}
                                maxLength={4000}
                                value={form.description}
                                onChange={changeField}
                                aria-invalid={Boolean(errors.description)}
                            />
                            {errors.description && <p className="plan-error">{errors.description}</p>}
                        </div>

                        <div className="plan-field">
                            <label htmlFor="ticket-steps">Шаги воспроизведения</label>
                            <textarea
                                id="ticket-steps"
                                name="stepsToReproduce"
                                placeholder={'1. Добавить товар в корзину\n2. Перейти к оформлению\n3. Нажать «Подтвердить заказ»'}
                                rows={4}
                                maxLength={4000}
                                value={form.stepsToReproduce}
                                onChange={changeField}
                            />
                        </div>
                    </fieldset>

                    {!isEdit && (
                        <div className="plan-field">
                            <label htmlFor="ticket-files">Логи и скриншоты</label>
                            <div
                                className={isDragging ? 'file-drop file-drop-active' : 'file-drop'}
                                onDragOver={(event) => {
                                    event.preventDefault()
                                    setIsDragging(true)
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={dropFiles}
                                onClick={() => fileInputRef.current.click()}
                            >
                                Перетащите файлы сюда или выберите на компьютере
                            </div>
                            <input
                                id="ticket-files"
                                ref={fileInputRef}
                                className="file-input"
                                type="file"
                                multiple
                                accept={allowedExtensions.join(',')}
                                onChange={chooseFiles}
                            />
                            {fileError && <p className="plan-error">{fileError}</p>}

                            {files.length > 0 && (
                                <ul className="file-list">
                                    {files.map((file, index) => (
                                        <li key={`${file.name}-${index}`} className="file-list-item">
                                            <span>
                                                {file.name} ({formatSize(file.size)})
                                            </span>
                                            <button type="button" className="row-button" onClick={() => removeFile(index)}>
                                                Убрать
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                    {formError && <p className="plan-error">{formError}</p>}

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => navigate(isEdit ? `/tickets/${editId}` : '/tickets')}>
                            Отмена
                        </button>
                        <button type="submit" className="plan-button plan-button-primary" disabled={isSaving}>
                            {isEdit ? (isSaving ? 'Сохраняем…' : 'Сохранить') : isSaving ? 'Создаём…' : 'Создать тикет'}
                        </button>
                    </div>
                </form>
            )}
        </>
    )
}