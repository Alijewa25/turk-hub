from pydantic import BaseModel, BeforeValidator, Field, computed_field, model_validator
from typing import Annotated, Any, Optional, Dict, List, Literal
from datetime import datetime
from country_utils import normalize_country


CountryValue = Annotated[Optional[str], BeforeValidator(normalize_country)]


class ProjectCreate(BaseModel):
    title: str
    description: str
    required_skills: str
    target_countries: Optional[str] = None
    contact_info: Optional[str] = None


class ProjectResponse(BaseModel):
    id: int
    title: str
    description: str
    required_skills: Optional[str] = None
    target_countries: Optional[str] = None
    contact_info: Optional[str] = None
    owner_id: Optional[int] = None
    member_ids: List[int] = []
    member_count: int = 0
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class UserCreate(BaseModel):
    full_name: str
    email: str
    password: str = Field(..., min_length=8)
    username: Optional[str] = None
    country: CountryValue = None
    account_type: Literal["individual", "organization"] = "individual"
    org_name: Optional[str] = None
    org_category: Optional[str] = None
    website: Optional[str] = None
    bio: Optional[str] = None


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    username: Optional[str] = None
    country: CountryValue = None
    university: Optional[str] = None
    bio: Optional[str] = None
    profile_picture: Optional[str] = None
    avatar_url: Optional[str] = None
    account_type: Literal["individual", "organization"] = "individual"
    is_admin: bool = False
    is_verified: bool = False
    org_name: Optional[str] = None
    org_category: Optional[str] = None
    website: Optional[str] = None

    class Config:
        from_attributes = True


class PublicUserInfo(BaseModel):
    id: int
    full_name: str
    username: Optional[str] = None
    country: CountryValue = None
    university: Optional[str] = None
    bio: Optional[str] = None
    profile_picture: Optional[str] = None
    avatar_url: Optional[str] = None
    account_type: Literal["individual", "organization"] = "individual"
    is_verified: bool = False
    org_name: Optional[str] = None
    org_category: Optional[str] = None
    website: Optional[str] = None

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    username: Optional[str] = None
    full_name: Optional[str] = None
    country: CountryValue = None
    university: Optional[str] = None
    bio: Optional[str] = None
    profile_picture: Optional[str] = None
    avatar_url: Optional[str] = None
    skills: Optional[list] = None
    institution: Optional[str] = None
    metadata: Optional[dict] = None
    account_type: Optional[Literal["individual", "organization"]] = None
    org_name: Optional[str] = None
    org_category: Optional[str] = None
    website: Optional[str] = None

class UserFollowInfo(PublicUserInfo):
    role: Optional[str] = None
    followers_count: int = 0
    following_count: int = 0
    posts_count: int = 0
    is_following: bool = False

class FollowStatus(BaseModel):
    following: bool
    followers: int

class Token(BaseModel):
    access_token: str
    token_type: str

class StoryCreate(BaseModel):
    text: str = ""
    media_url: Optional[str] = None
    country: CountryValue = None


class StoryResponse(BaseModel):
    id: int
    user: PublicUserInfo
    country: CountryValue = None
    text: Optional[str] = None
    media_url: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PostCreate(BaseModel):
    body: Optional[str] = ""
    image_url: Optional[str] = None
    file_url: Optional[str] = None
    file_name: Optional[str] = None


class NewsCreate(BaseModel):
    title: str
    content: str
    category: str = "General"
    cover_image_url: Optional[str] = None


class NewsResponse(BaseModel):
    id: int
    title: str
    content: str
    category: str
    cover_image_url: Optional[str] = None
    status: str
    is_pinned: bool = False
    author_id: int
    created_at: Optional[datetime] = None
    author: Optional[PublicUserInfo] = None

    class Config:
        from_attributes = True


class AdminNewsUpdate(BaseModel):
    status: Optional[Literal["approved", "rejected"]] = None
    is_pinned: Optional[bool] = None


class AdminUserResponse(BaseModel):
    id: int
    username: Optional[str] = None
    email: str
    full_name: str
    org_name: Optional[str] = None
    account_type: Literal["individual", "organization"] = "individual"
    is_verified: bool = False
    is_admin: bool = False
    country: CountryValue = None
    created_at: Optional[datetime] = None
    avatar_url: Optional[str] = None

    class Config:
        from_attributes = True


class AdminStatsResponse(BaseModel):
    total_users: int
    individual_users: int
    organization_users: int
    verified_organizations: int
    total_posts: int
    total_comments: int
    pending_news: int
    approved_news: int
    total_projects: int


class PostResponse(BaseModel):
    id: int
    user_id: int
    body: Optional[str] = None
    image_url: Optional[str] = None
    file_url: Optional[str] = None
    file_name: Optional[str] = None
    likes_count: int = 0
    comments_count: int = 0
    is_liked: bool = False
    liked_by_me: bool = False
    source_lang: Optional[str] = None
    is_saved: bool = False
    created_at: Optional[datetime] = None
    author: Optional[PublicUserInfo] = None

    class Config:
        from_attributes = True


class CommentCreate(BaseModel):
    text: Optional[str] = None
    body: Optional[str] = None
    parent_id: Optional[int] = None


class CommentResponse(BaseModel):
    id: int
    post_id: int
    user_id: int
    parent_id: Optional[int] = None
    text: str
    body: str
    source_lang: Optional[str] = None
    created_at: Optional[datetime] = None
    author: Optional[PublicUserInfo] = None
    replies: List["CommentResponse"] = []

    class Config:
        from_attributes = True


CommentResponse.model_rebuild()


class TranslationRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    target_lang: str
    source_lang: Optional[str] = None


class TranslationResponse(BaseModel):
    original_text: str
    translated_text: str
    source_lang: str
    target_lang: str
    provider: str
    same_language: bool = False


class MessageCreate(BaseModel):
    receiver_id: Optional[int] = None
    content: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def _accept_legacy_field_names(cls, data: Any):
        if not isinstance(data, dict):
            return data
        data = dict(data)

        receiver = data.get("receiver_id")
        if receiver in (None, ""):
            for key in (
                "recipient_id",
                "recipientId",
                "receiverId",
                "to_user_id",
                "to",
                "user_id",
            ):
                if data.get(key) not in (None, ""):
                    receiver = data[key]
                    break
        if receiver not in (None, ""):
            if isinstance(receiver, str):
                receiver = receiver.strip()
            try:
                data["receiver_id"] = int(receiver)
            except (TypeError, ValueError):
                data["receiver_id"] = receiver

        content = data.get("content")
        if content in (None, ""):
            for key in ("body", "text", "message"):
                if data.get(key) not in (None, ""):
                    content = data[key]
                    break
        if content is not None:
            data["content"] = content

        return data


class MessageResponse(BaseModel):
    id: int
    sender_id: int
    receiver_id: int
    content: str
    read: int = 0
    created_at: Optional[datetime] = None
    sender: Optional[PublicUserInfo] = None
    receiver: Optional[PublicUserInfo] = None

    class Config:
        from_attributes = True


class RoomMessageResponse(BaseModel):
    id: int
    room_id: str
    sender_id: int
    sender_name: Optional[str] = None
    sender_username: Optional[str] = None
    sender_country: Optional[str] = None
    sender_avatar: Optional[str] = None
    content: str
    created_at: Optional[datetime] = None

class DictionaryBase(BaseModel):
    root_concept: str
    proto_root: Optional[str] = None
    az_val: Optional[str] = None
    tr_val: Optional[str] = None
    kk_val: Optional[str] = None
    uz_val: Optional[str] = None
    ky_val: Optional[str] = None
    tm_val: Optional[str] = None
    etymology_note: Optional[str] = None


class DictionaryCreate(BaseModel):
    root_concept: str
    proto_root: Optional[str] = None
    az_val: Optional[str] = None
    tr_val: Optional[str] = None
    kk_val: Optional[str] = None
    uz_val: Optional[str] = None
    ky_val: Optional[str] = None
    tm_val: Optional[str] = None
    etymology_note: Optional[str] = None


class DictionaryResponse(DictionaryBase):
    id: int
    source: Optional[str] = None

    @computed_field
    @property
    def dialects(self) -> Dict[str, Optional[str]]:
        return {
            "aze": self.az_val,
            "tur": self.tr_val,
            "kaz": self.kk_val,
            "uzb": self.uz_val,
            "kyg": self.ky_val,
            "tkm": self.tm_val,
        }

    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    actor_id: Optional[int] = None
    type: str
    entity_type: Optional[str] = None
    entity_id: Optional[int] = None
    content: Optional[str] = None
    actor_name: Optional[str] = None
    actor_avatar: Optional[str] = None
    post_id: Optional[int] = None
    message: Optional[str] = None
    is_read: int = 0
    created_at: Optional[datetime] = None
    actor: Optional[PublicUserInfo] = None

    class Config:
        from_attributes = True


class NotificationsListResponse(BaseModel):
    unread_count: int
    notifications: List[NotificationResponse]
    items: List[NotificationResponse] = []


class NotificationReadRequest(BaseModel):
    id: Optional[int] = None
    notification_id: Optional[int] = None
    ids: Optional[List[int]] = None
    mark_all: Optional[bool] = False
