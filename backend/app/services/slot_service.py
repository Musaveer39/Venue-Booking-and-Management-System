from datetime import date, timedelta
from sqlalchemy.orm import Session
from app.models import HallSlot

def generate_slots(db: Session, hall_id: str, days: int = 30):
    today = date.today()

    for i in range(days):
        slot_date = today + timedelta(days=i)

        for slot in ["AFTERNOON", "EVENING"]:
            exists = db.query(HallSlot).filter_by(
                hall_id=hall_id,
                date=slot_date,
                slot_type=slot
            ).first()

            if not exists:
                db.add(
                    HallSlot(
                        hall_id=hall_id,
                        date=slot_date,
                        slot_type=slot
                    )
                )

    db.commit()
