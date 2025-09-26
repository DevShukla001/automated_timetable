@"

\# Automated Timetable Management System



A \*\*Final Year Project\*\* for managing and generating class timetables with role-based access (Admin/Teacher).



\## 🚀 Features

\- Admin: create, update, and manage timetables.

\- Teacher: view assigned timetable.

\- JWT authentication \& role-based access.

\- Frontend: React + Vite

\- Backend: FastAPI + Express



\## 📂 Project Structure

automated\_timetable/

│── backend/

│── frontend/

│── README.md



\## ⚙️ Installation

\### Backend

cd backend

.\\venv\\Scripts\\activate

pip install -r requirements.txt

uvicorn api:app --reload --port 8000

npm install

node server.js



\### Frontend

cd frontend

npm install

npm run dev



\## 🔑 Roles

\- \*\*Admin\*\* → Full control

\- \*\*Teacher\*\* → Read-only timetable



"@ | Out-File -Encoding UTF8 README.md



