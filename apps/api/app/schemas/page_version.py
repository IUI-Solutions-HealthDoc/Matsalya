from pydantic import BaseModel


class ConsentVersionRead(BaseModel):
    """The privacy policy version a visitor agrees to when submitting the enquiry form."""

    version: int
