function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="brand">
          <svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="31" fill="#fff" />
            <path
              d="M22 50 L22 42 C22 35 25 30 29 27 L23.5 25.5 C21.5 25 20.8 23 22.4 21.6 L30 15 C31.5 11.5 35 9.5 38.5 11 L40 7.5 L42 12.5 C47 16 48.5 23 47 31 C45.8 37.5 44 43 44 50 Z"
              fill="#C8102E"
            />
            <circle cx="35" cy="17.5" r="1.4" fill="#fff" />
          </svg>
          ttc<span>&nbsp;correio</span>
        </div>

        {user && (
          <div className="user">
            <span>{user.name}</span>
            <button type="button" className="btn-sair" onClick={onLogout}>
              Sair
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;
