import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import ScenarioGallery, { type ScenarioEntry } from './ScenarioGallery';
import { SHOW_SCENARIO } from './scenarioLink';

const SCENARIOS: ScenarioEntry[] = [
  {
    id: 'ship-a-feature',
    title: 'Shipping a feature with your team',
    summary: 'You build search on a branch.',
    cast: [
      { id: 'you', name: 'You', role: 'developer' },
      { id: 'ci', name: 'CI runner', role: 'bot' },
    ],
    concepts: ['Core Workflow', 'Branching & Merging'],
    choicePoints: 1,
    component: () => <div data-testid="scenario-body">scenario body</div>,
  },
];

const LocationProbe = () => {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
};

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <ScenarioGallery scenarios={SCENARIOS} />
      <LocationProbe />
    </MemoryRouter>
  );

const location = () => screen.getByTestId('location').textContent!;

describe('ScenarioGallery', () => {
  it('shows cards with cast, concepts linked to their sections and choice points', () => {
    renderAt('/git?section=Visualization');
    expect(screen.getByRole('heading', { name: 'Scenarios' })).toBeInTheDocument();
    expect(screen.getByText('Shipping a feature with your team')).toBeInTheDocument();
    expect(screen.getByText('CI runner')).toBeInTheDocument();
    expect(screen.getByText('1 choice point')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Branching & Merging' })).toHaveAttribute(
      'href',
      '/git?section=Branching%20%26%20Merging'
    );
    expect(screen.queryByTestId('scenario-body')).not.toBeInTheDocument();
  });

  it('opens a scenario from its deep link', () => {
    renderAt('/git?section=Visualization&scenario=ship-a-feature');
    expect(screen.getByTestId('scenario-body')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Scenarios' })).not.toBeInTheDocument();
  });

  it('shows the gallery for an unknown scenario id', () => {
    renderAt('/git?section=Visualization&scenario=nope');
    expect(screen.getByRole('heading', { name: 'Scenarios' })).toBeInTheDocument();
    expect(screen.queryByTestId('scenario-body')).not.toBeInTheDocument();
  });

  it('opening and closing a card keeps the other search params', async () => {
    const user = userEvent.setup();
    renderAt('/git?section=Visualization&utm=x');

    await user.click(screen.getByRole('button', { name: /Open scenario/ }));
    expect(screen.getByTestId('scenario-body')).toBeInTheDocument();
    const params = new URLSearchParams(location().split('?')[1]);
    expect(params.get('section')).toBe('Visualization');
    expect(params.get('utm')).toBe('x');
    expect(params.get('scenario')).toBe('ship-a-feature');

    await user.click(screen.getByRole('button', { name: 'All scenarios' }));
    expect(location()).toBe('/git?section=Visualization&utm=x');
  });
});

describe('a link that shows the scenario', () => {
  const URL = '/git?section=Visualization&scenario=ship-a-feature';
  const scrolled = vi.fn();
  const original = Element.prototype.scrollIntoView;
  beforeEach(() => {
    scrolled.mockClear();
    Element.prototype.scrollIntoView = function () {
      scrolled(this.getAttribute('aria-label'));
    };
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = original;
  });

  const Page = () => {
    const navigate = useNavigate();
    return (
      <>
        <ScenarioGallery scenarios={SCENARIOS} />
        <Link to={URL} state={SHOW_SCENARIO}>
          show it
        </Link>
        <Link to={URL}>plain</Link>
        <button onClick={() => navigate(-1)}>back</button>
        <button onClick={() => navigate(1)}>forward</button>
      </>
    );
  };
  const renderPage = (url: string) =>
    render(<Page />, {
      wrapper: ({ children }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>,
    });
  const press = (name: string) =>
    userEvent.click(screen.queryByRole('link', { name }) ?? screen.getByRole('button', { name }));

  it('scrolls to the scenario, also when it is open already', async () => {
    renderPage('/git?section=Visualization');
    await press('show it');
    expect(screen.getByTestId('scenario-body')).toBeInTheDocument();
    expect(scrolled.mock.calls).toEqual([['Scenario']]);
    await press('show it');
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it('leaves the scroll position alone on Back, Forward, a deep link and any other link', async () => {
    renderPage('/git?section=Visualization');
    await press('show it');
    await press('back');
    await press('forward');
    expect(screen.getByTestId('scenario-body')).toBeInTheDocument();
    expect(scrolled).toHaveBeenCalledTimes(1);
    await press('back');
    await press('plain');
    await press('back');
    await press(`Open scenario: ${SCENARIOS[0].title}`);
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it('does not scroll when the page itself is opened at the scenario', () => {
    renderPage(URL);
    expect(screen.getByTestId('scenario-body')).toBeInTheDocument();
    expect(scrolled).not.toHaveBeenCalled();
  });
});
