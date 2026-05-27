import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { LogOut, Shield, Trophy } from "lucide-react";
import "./styles.css";

const API = "/api";

const tabs = [
  ["teams", "Команды"],
  ["players", "Игроки"],
  ["stadiums", "Стадионы"],
  ["matches", "Матчи"],
  ["reports", "Запросы"],
  ["admin", "Админ/Логи"]
];

const entityConfig = {
  teams: {
    title: "Команды",
    endpoint: "teams",
    columns: ["name", "city", "coach_name", "last_season_place"],
    labels: { name: "Название", city: "Город", coach_name: "Тренер", last_season_place: "Место" },
    initial: { name: "", city: "", coach_name: "", last_season_place: 1 }
  },
  players: {
    title: "Игроки",
    endpoint: "players",
    columns: ["full_name", "team_name", "age", "shirt_number", "position"],
    labels: { full_name: "ФИО", team_id: "Команда", team_name: "Команда", age: "Возраст", shirt_number: "Номер", position: "Амплуа" },
    initial: { team_id: "", full_name: "", age: 18, shirt_number: 1, position: "" }
  },
  stadiums: {
    title: "Стадионы",
    endpoint: "stadiums",
    columns: ["name", "city", "capacity"],
    labels: { name: "Название", city: "Город", capacity: "Вместимость" },
    initial: { name: "", city: "", capacity: 10000 }
  },
  matches: {
    title: "Матчи",
    endpoint: "matches",
    columns: ["match_date", "home_team", "away_team", "stadium_name", "score", "ticket_price"],
    labels: { match_date: "Дата", home_team_id: "Хозяева", away_team_id: "Гости", stadium_id: "Стадион", home_team: "Хозяева", away_team: "Гости", stadium_name: "Стадион", score: "Счет", ticket_price: "Билет", home_score: "Голы хозяев", away_score: "Голы гостей" },
    initial: { home_team_id: "", away_team_id: "", stadium_id: "", match_date: "2026-06-20", home_score: "", away_score: "" }
  }
};

function getScore(row) {
  if (row.home_score === null || row.away_score === null) return "-:-";
  return `${row.home_score}:${row.away_score}`;
}

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(JSON.parse(localStorage.getItem("user") || "null"));
  const [active, setActive] = useState("teams");

  function onLogin(payload) {
    localStorage.setItem("token", payload.token);
    localStorage.setItem("user", JSON.stringify(payload.user));
    setToken(payload.token);
    setUser(payload.user);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
  }

  if (!token) return <Login onLogin={onLogin} />;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><Trophy size={26} /> Первенство</div>
        <div className="role"><Shield size={16} /> {user.username} · {user.role}</div>
        <nav>
          {tabs.map(([key, label]) => (
            <button key={key} className={active === key ? "active" : ""} onClick={() => setActive(key)}>
              {label}
            </button>
          ))}
        </nav>
        <button className="logout" onClick={logout}><LogOut size={16} /> Выйти</button>
      </aside>
      <main>
        {active === "reports" ? <Reports token={token} /> :
          active === "admin" ? <Admin token={token} user={user} /> :
          <EntityPage entity={active} token={token} user={user} />}
      </main>
    </div>
  );
}

function Login({ onLogin }) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) return setError(data.message || "Ошибка входа");
    onLogin(data);
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <Trophy size={40} />
        <h1>Футбольное первенство</h1>
        <p>Вход в систему учета команд, игроков, стадионов и матчей</p>
        <label>Логин<input value={username} onChange={(e) => setUsername(e.target.value)} /></label>
        <label>Пароль<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <div className="error">{error}</div>}
        <button>Войти</button>
        <small>admin/admin123 · user/user123 · guest/guest123</small>
      </form>
    </div>
  );
}

function useApi(token) {
  return useMemo(() => async (path, options = {}) => {
    const res = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    });
    if (res.status === 204) return null;
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Ошибка запроса");
    return data;
  }, [token]);
}

function EntityPage({ entity, token, user }) {
  const config = entityConfig[entity];
  const api = useApi(token);
  const [rows, setRows] = useState([]);
  const [teams, setTeams] = useState([]);
  const [stadiums, setStadiums] = useState([]);
  const [form, setForm] = useState(config.initial);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState("");
  const readonly = user.role === "guest";

  async function load() {
    const [data, teamData, stadiumData] = await Promise.all([
      api(`/${config.endpoint}`),
      api("/teams"),
      api("/stadiums")
    ]);
    setRows(data);
    setTeams(teamData);
    setStadiums(stadiumData);
  }

  useEffect(() => { load().catch((e) => setMessage(e.message)); }, [entity]);

  function edit(row) {
    setEditing(row.id);
    setForm({ ...config.initial, ...row, match_date: row.match_date?.slice(0, 10) || row.match_date });
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    try {
      await api(`/${config.endpoint}${editing ? `/${editing}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(form)
      });
      setForm(config.initial);
      setEditing(null);
      setMessage("Данные сохранены");
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function remove(id) {
    setMessage("");
    try {
      await api(`/${config.endpoint}/${id}`, { method: "DELETE" });
      setMessage("Запись удалена");
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  const filtered = rows.filter((row) => JSON.stringify(row).toLowerCase().includes(filter.toLowerCase()));

  return (
    <section>
      <header className="page-header">
        <div><h1>{config.title}</h1><p>Просмотр, поиск и управление данными раздела</p></div>
        <input className="search" placeholder="Поиск..." value={filter} onChange={(e) => setFilter(e.target.value)} />
      </header>
      {message && <div className={message.includes("Ошибка") || message.includes("прав") || message.includes("Team") ? "error" : "notice"}>{message}</div>}
      {!readonly && <Form config={config} form={form} setForm={setForm} submit={submit} teams={teams} stadiums={stadiums} editing={editing} />}
      {readonly && <div className="notice">Роль guest имеет доступ только на просмотр данных.</div>}
      <DataTable config={config} rows={filtered} onEdit={edit} onDelete={remove} readonly={readonly} />
    </section>
  );
}

function Form({ config, form, setForm, submit, teams, stadiums, editing }) {
  const fields = Object.keys(config.initial);
  return (
    <form className="form-grid" onSubmit={submit}>
      {fields.map((field) => {
        if (field.endsWith("team_id")) {
          return <label key={field}>{config.labels[field]}<select value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })}><option value="">Выберите</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>;
        }
        if (field === "stadium_id") {
          return <label key={field}>{config.labels[field]}<select value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })}><option value="">Выберите</option>{stadiums.map((stadium) => <option key={stadium.id} value={stadium.id}>{stadium.name}</option>)}</select></label>;
        }
        return <label key={field}>{config.labels[field]}<input type={field.includes("date") ? "date" : "text"} value={form[field] ?? ""} onChange={(e) => setForm({ ...form, [field]: e.target.value })} /></label>;
      })}
      <button>{editing ? "Сохранить" : "Добавить"}</button>
    </form>
  );
}

function DataTable({ config, rows, onEdit, onDelete, readonly }) {
  return (
    <table>
      <thead><tr>{config.columns.map((col) => <th key={col}>{config.labels[col]}</th>)}<th>Действия</th></tr></thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            {config.columns.map((col) => <td key={col}>{col === "score" ? getScore(row) : String(row[col] ?? "")}</td>)}
            <td className="actions">
              {!readonly && <><button onClick={() => onEdit(row)}>Изменить</button><button onClick={() => onDelete(row.id)}>Удалить</button></>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Reports({ token }) {
  const api = useApi(token);
  const [teams, setTeams] = useState([]);
  const [stadiums, setStadiums] = useState([]);
  const [params, setParams] = useState({ teamId: "1", stadiumId: "1", date: "2026-06-01", awayTeamId: "2" });
  const [result, setResult] = useState([]);
  const [title, setTitle] = useState("Результаты запроса");

  useEffect(() => {
    Promise.all([api("/teams"), api("/stadiums")]).then(([t, s]) => { setTeams(t); setStadiums(s); });
  }, []);

  async function run(type) {
    const routes = {
      team: [`/reports/team-matches/${params.teamId}`, "Даты встреч команды"],
      players: [`/reports/stadium-players?stadiumId=${params.stadiumId}&date=${params.date}`, "Игроки встречи на стадионе"],
      price: [`/reports/ticket-price?homeTeamId=${params.teamId}&awayTeamId=${params.awayTeamId}&stadiumId=${params.stadiumId}`, "Цена билета"],
      diff: ["/reports/goal-difference", "Разница забитых и пропущенных"],
      prizes: ["/reports/prize-teams", "Призовые места"],
      schedule: ["/reports/stadium-schedule", "Расписание по стадионам"]
    };
    const [path, name] = routes[type];
    const data = await api(path);
    setTitle(name);
    setResult(Array.isArray(data) ? data : data.table || [data.best, data.worst].filter(Boolean) || [data]);
  }

  return (
    <section>
      <header className="page-header"><div><h1>Запросы и отчеты</h1><p>Готовые выборки по условию задания</p></div></header>
      <div className="report-controls">
        <select value={params.teamId} onChange={(e) => setParams({ ...params, teamId: e.target.value })}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select value={params.awayTeamId} onChange={(e) => setParams({ ...params, awayTeamId: e.target.value })}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select value={params.stadiumId} onChange={(e) => setParams({ ...params, stadiumId: e.target.value })}>{stadiums.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <input type="date" value={params.date} onChange={(e) => setParams({ ...params, date: e.target.value })} />
      </div>
      <div className="button-row">
        <button onClick={() => run("team")}>Игры команды</button>
        <button onClick={() => run("players")}>Игроки встречи</button>
        <button onClick={() => run("price")}>Цена билета</button>
        <button onClick={() => run("diff")}>Разница голов</button>
        <button onClick={() => run("prizes")}>Призеры</button>
        <button onClick={() => run("schedule")}>Расписание</button>
      </div>
      <ResultTable title={title} rows={result} />
    </section>
  );
}

function ResultTable({ title, rows }) {
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  const display = (value) => typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "");
  return <div><h2>{title}</h2><table><thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{columns.map((c) => <td key={c}>{display(row[c])}</td>)}</tr>)}</tbody></table></div>;
}

function Admin({ token, user }) {
  const api = useApi(token);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (user.role !== "admin") return setMessage("Раздел доступен только администратору");
    Promise.all([api("/users"), api("/audit-logs")]).then(([u, l]) => { setUsers(u); setLogs(l); }).catch((e) => setMessage(e.message));
  }, []);

  if (message) return <section><h1>Админ/Логи</h1><div className="error">{message}</div></section>;
  return <section><h1>Админ/Логи</h1><h2>Пользователи</h2><ResultTable title="" rows={users} /><h2>Журнал аудита</h2><ResultTable title="" rows={logs} /></section>;
}

createRoot(document.getElementById("root")).render(<App />);
