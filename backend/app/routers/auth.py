from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.dependencies import get_current_auth
from app.models.workspace import LocalUser, Workspace, WorkspaceMember
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    UserProfileResponse,
    WorkspaceMemberResponse,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)
from app.security.auth import AuthContext, create_local_access_token, verify_password

router = APIRouter(tags=["auth", "workspace"])


@router.post("/api/v1/auth/login", response_model=LoginResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    email = payload.email.strip().lower()

    if settings.LOCAL_DEV_MODE:
        user = (
            await db.execute(select(LocalUser).where(LocalUser.email == email))
        ).scalar_one_or_none()
        if user and verify_password(payload.password, user.password_hash):
            member = (
                await db.execute(
                    select(WorkspaceMember).where(WorkspaceMember.user_id == user.id).limit(1)
                )
            ).scalar_one_or_none()
            if member is None:
                raise HTTPException(status_code=403, detail="User is not assigned to a workspace.")
            ws = (
                await db.execute(select(Workspace).where(Workspace.id == member.workspace_id))
            ).scalar_one()
            token = create_local_access_token(
                user_id=user.id,
                email=user.email,
                workspace_id=ws.id,
                role=member.role,
            )
            return LoginResponse(
                access_token=token,
                user=UserProfileResponse(
                    user_id=user.id,
                    email=user.email,
                    full_name=user.full_name,
                    workspace_id=ws.id,
                    workspace_name=ws.name,
                    role=member.role,
                    auth_mode="local",
                ),
            )

    if settings.is_supabase_configured:
        import httpx

        url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/token?grant_type=password"
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                url,
                headers={"apikey": settings.SUPABASE_ANON_KEY, "Content-Type": "application/json"},
                json={"email": email, "password": payload.password},
            )
        if resp.status_code == 200:
            data = resp.json()
            supa_user = data["user"]
            import uuid

            uid = uuid.UUID(supa_user["id"])
            member = (
                await db.execute(select(WorkspaceMember).where(WorkspaceMember.user_id == uid).limit(1))
            ).scalar_one_or_none()
            if member is None:
                raise HTTPException(status_code=403, detail="User is not assigned to a workspace.")
            ws = (
                await db.execute(select(Workspace).where(Workspace.id == member.workspace_id))
            ).scalar_one()
            return LoginResponse(
                access_token=data["access_token"],
                user=UserProfileResponse(
                    user_id=uid,
                    email=supa_user.get("email", email),
                    full_name=member.full_name or email,
                    workspace_id=ws.id,
                    workspace_name=ws.name,
                    role=member.role,
                    auth_mode="supabase",
                ),
            )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password.",
    )


@router.get("/api/v1/auth/me", response_model=UserProfileResponse)
async def get_me(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    ws = (await db.execute(select(Workspace).where(Workspace.id == auth.workspace_id))).scalar_one()
    return UserProfileResponse(
        user_id=auth.user_id,  # type: ignore[arg-type]
        email=auth.email or "",
        full_name=auth.actor_label,
        workspace_id=ws.id,
        workspace_name=ws.name,
        role=auth.role,
        auth_mode=auth.auth_method,
    )


@router.get("/api/v1/workspace", response_model=WorkspaceResponse)
async def get_workspace(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    return (await db.execute(select(Workspace).where(Workspace.id == auth.workspace_id))).scalar_one()


@router.patch("/api/v1/workspace", response_model=WorkspaceResponse)
async def update_workspace(
    payload: WorkspaceUpdateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    auth.require_admin_role()
    ws = (await db.execute(select(Workspace).where(Workspace.id == auth.workspace_id))).scalar_one()
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(ws, field, val)
    await db.commit()
    await db.refresh(ws)
    return ws


@router.get("/api/v1/workspace/members", response_model=list[WorkspaceMemberResponse])
async def list_workspace_members(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(WorkspaceMember).where(WorkspaceMember.workspace_id == auth.workspace_id)
    return list((await db.execute(stmt)).scalars().all())
