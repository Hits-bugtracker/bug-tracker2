import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth.js'
import { getSoftwareList } from '../api/software.js'
import { getTickets } from '../api/tickets.js'

const statusLabels = {
    New: 'Новый',
    Planned: 'Запланирован',
    InProgress: 'В работе',
    InReview: 'На проверке',
    Rework: 'На доработке',
    Closed: 'Закрыт',
}

const priorityLabels = {
    High: 'Высокий',
    Medium: 'Средний',
    Low: 'Низкий',
}

const emptyFilters = { softwareId: '', status: '', priority: '' }

function formatDeadline(value) {
    if (!value) {
        return '—'
    }
    const [year, month, day] = value.split('-')
    return `${day}.${month}.${year}`
}

export default function TicketsPage() {
    const { user } = useAuth()
    const navigate = useNavigate()
    const canCreate = user?.role === 'Tester'
    const [tickets, setTickets] = useState([])
    const [status, setStatus] = useState('loading')
    const [loadError, setLoadError] = useState('')
    const [reloadKey, setReloadKey] = useState(0)

    const [softwareList, setSoftwareList] = useState([])
    const [filters, setFilters] = useState(emptyFilters)
    const [searchText, setSearchText] = useState('')
    const [search, setSearch] = useState('')

    const hasFilters = Boolean(filters.softwareId || filters.status || filters.priority || search)

    useEffect(() => {
        let ignore = false

        getSoftwareList()
            .then((items) => {
                if (!ignore) {
                    setSoftwareList(items)
                }
            })
            .catch(() => {})

        return () => {
            ignore = true
        }
    }, [])

    useEffect(() => {
        const timer = setTimeout(() => setSearch(searchText.trim()), 400)
        return () => clearTimeout(timer)
    }, [searchText])

    useEffect(() => {
        let ignore = false

        getTickets({ ...filters, search })
            .then((items) => {
                if (ignore) {
                    return
                }
                setTickets(items)
                setStatus('ready')
            })
            .catch((error) => {
                if (ignore) {
                    return
                }
                setLoadError(error.message)
                setStatus('error')
            })

        return () => {
            ignore = true
        }
    }, [filters, search, reloadKey])

    function changeFilter(event) {
        setStatus('loading')
        setFilters({ ...filters, [event.target.name]: event.target.value })
    }

    function changeSearch(event) {
        setSearchText(event.target.value)
    }

    function resetFilters() {
        setStatus('loading')
        setFilters(emptyFilters)
        setSearchText('')
        setSearch('')
    }

    function retryLoad() {
        setStatus('loading')
        setReloadKey(reloadKey + 1)
    }

    return (
        <>
            <div className="page-header">
                <h1>Тикеты</h1>

                {canCreate && (
                    <button type="button" className="primary-button" onClick={() => navigate('/tickets/new')}>
                        + Создать тикет
                    </button>
                )}
            </div>

            <div className="ticket-filters">
                <div className="ticket-filter">
                    <label htmlFor="filter-software">ПО</label>
                    <select id="filter-software" name="softwareId" value={filters.softwareId} onChange={changeFilter}>
                        <option value="">Все</option>
                        {softwareList.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="ticket-filter">
                    <label htmlFor="filter-status">Статус</label>
                    <select id="filter-status" name="status" value={filters.status} onChange={changeFilter}>
                        <option value="">Все</option>
                        {Object.entries(statusLabels).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="ticket-filter">
                    <label htmlFor="filter-priority">Приоритет</label>
                    <select id="filter-priority" name="priority" value={filters.priority} onChange={changeFilter}>
                        <option value="">Все</option>
                        {Object.entries(priorityLabels).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="ticket-filter ticket-filter-search">
                    <label htmlFor="filter-search">Поиск</label>
                    <input
                        id="filter-search"
                        type="text"
                        placeholder="Название или ID"
                        value={searchText}
                        onChange={changeSearch}
                    />
                </div>
            </div>

            {status === 'loading' && (
                <div className="software-empty">
                    <p>Загрузка…</p>
                </div>
            )}

            {status === 'error' && (
                <div className="software-empty">
                    <p>Не удалось загрузить тикеты</p>
                    <p>{loadError}</p>
                    <button type="button" className="plan-button" onClick={retryLoad}>
                        Повторить
                    </button>
                </div>
            )}

            {status === 'ready' && tickets.length === 0 && (
                <div className="software-empty">
                    {hasFilters ? (
                        <>
                            <p>Ничего не найдено</p>
                            <p>Попробуйте изменить фильтры или поисковый запрос</p>
                            <button type="button" className="plan-button" onClick={resetFilters}>
                                Сбросить фильтры
                            </button>
                        </>
                    ) : (
                        <>
                            <p>Тикетов пока нет</p>
                            {canCreate && (
                                <p>Создайте первый тикет, чтобы зафиксировать баг</p>
                            )}
                        </>
                    )}
                </div>
            )}

            {status === 'ready' && tickets.length > 0 && (
                <div className="software-table-container">
                    <table className="software-table tickets-table">
                        <thead>
                            <tr>
                                <th scope="col">ID</th>
                                <th scope="col">Название</th>
                                <th scope="col">ПО</th>
                                <th scope="col">Приоритет</th>
                                <th scope="col">Статус</th>
                                <th scope="col">Ответственный</th>
                                <th scope="col">Дедлайн</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tickets.map((ticket) => (
                                <tr
                                    key={ticket.id}
                                    className="ticket-row"
                                    onClick={() => navigate(`/tickets/${ticket.id}`)}
                                >
                                    <td>
                                        <Link to={`/tickets/${ticket.id}`} onClick={(event) => event.stopPropagation()}>
                                            BUG-{String(ticket.id).padStart(2, '0')}
                                        </Link>
                                    </td>
                                    <td>{ticket.title}</td>
                                    <td>{ticket.softwareName}</td>
                                    <td>{priorityLabels[ticket.priority]}</td>
                                    <td>
                                        <span className="ticket-status">{statusLabels[ticket.status]}</span>
                                    </td>
                                    <td>{ticket.assigneeName || '—'}</td>
                                    <td>{formatDeadline(ticket.deadline)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    )
}