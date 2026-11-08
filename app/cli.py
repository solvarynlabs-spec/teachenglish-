"""Administration en ligne de commande.

    python -m app.cli make-admin prof@univ.dz          # droits d'administration de la plateforme
    python -m app.cli revoke-admin prof@univ.dz
    python -m app.cli set-plan prof@univ.dz pro         # plan d'un utilisateur
    python -m app.cli list-admins
    python -m app.cli purge                             # politique de conservation (aussi lancée chaque jour par l'app)
"""
import argparse
import sys

from sqlalchemy import select

from app.db import run_migrations, session_scope
from app.services.roles import set_role
from app.models import User
from app.services.plans import PLANS
from app.services.privacy import purge_expired


def _user(session, email: str) -> User:
    user = session.scalar(select(User).where(User.email == email.strip().lower()))
    if user is None:
        sys.exit(f"Aucun compte pour {email}. Créez-le d'abord depuis l'application.")
    return user


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description="Administration TeachInEnglish")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("make-admin", help="donner les droits d'administration de la plateforme").add_argument("email")
    sub.add_parser("revoke-admin", help="retirer les droits d'administration").add_argument("email")
    set_plan = sub.add_parser("set-plan", help="changer le plan d'un utilisateur")
    set_plan.add_argument("email")
    set_plan.add_argument("plan", choices=list(PLANS))
    sub.add_parser("list-admins", help="lister les administrateurs")
    sub.add_parser("purge", help="appliquer la politique de conservation (données expirées)")
    args = parser.parse_args(argv)

    run_migrations()
    with session_scope() as session:
        if args.command == "make-admin":
            set_role(_user(session, args.email), "admin")
            print(f"{args.email} est maintenant administrateur de la plateforme.")
        elif args.command == "revoke-admin":
            set_role(_user(session, args.email), "learner")
            print(f"Droits d'administration retirés à {args.email}.")
        elif args.command == "set-plan":
            _user(session, args.email).plan = args.plan
            print(f"Plan de {args.email} : {PLANS[args.plan]['label']}.")
        elif args.command == "list-admins":
            for user in session.scalars(select(User).where(User.is_admin.is_(True))):
                print(user.email)
        elif args.command == "purge":
            for key, count in purge_expired(session).items():
                print(f"{key}: {count} supprimé(s)")


if __name__ == "__main__":
    main()
