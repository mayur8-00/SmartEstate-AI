from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "SmartEstate AI"
    secret_key: str = "development-only-change-me"
    access_token_expire_minutes: int = 15
    database_url: str = "mysql+pymysql://root:password@127.0.0.1:3306/smartestate_ai"
    frontend_origins: str = "http://localhost:5173"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

   
    # Gmail SMTP Configuration
    mail_username: str = ""
    mail_password: str = ""
    mail_from: str = ""

    smtp_server: str = "smtp.gmail.com"
    smtp_port: int = 587

    frontend_url: str = "http://localhost:5173"


settings = Settings()


