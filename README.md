# Football Championship App

Учебное web-приложение для курсовой работы по варианту "Футбол".

## Запуск

```bash
npm run install:all
cp server/.env.example server/.env
npm run db:setup
npm run dev
```

Тестовые пользователи:

- `admin` / `admin123`
- `user` / `user123`
- `guest` / `guest123`

По умолчанию API работает на `http://localhost:4000`, клиент на `http://localhost:5173`.
