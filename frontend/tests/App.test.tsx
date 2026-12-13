import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App shell', () => {
  it('renders the Eventora heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /eventora/i })).toBeInTheDocument();
  });
});
