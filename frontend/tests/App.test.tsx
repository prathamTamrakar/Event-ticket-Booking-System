import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App shell', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders Eventora navigation and redirects unauthenticated root visits to Sign in', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByText('Eventora')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /sign in to eventora/i })).toBeInTheDocument();
  });
});
