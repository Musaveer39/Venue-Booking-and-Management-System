from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import cities, halls, slots , bookings ,availability, auth , users, owner, admin, spaces, payments, media

app = FastAPI(title="Momentra API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(cities.router)
app.include_router(halls.router)
app.include_router(bookings.router)
app.include_router(slots.router)
app.include_router(availability.router)
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(owner.router)
app.include_router(admin.router)
app.include_router(spaces.router)
app.include_router(payments.router)
app.include_router(media.router)

@app.get("/")
def health():
    return {"status": "Backend running"}
