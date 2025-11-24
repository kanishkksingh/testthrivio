import { CalendarEvent, CalendarProvider } from "../types";

// Mock Initial Events
const MOCK_EVENTS: CalendarEvent[] = [
  {
    id: '1',
    title: 'Team Sync',
    start: new Date(new Date().setHours(10, 0, 0, 0)).toISOString(),
    end: new Date(new Date().setHours(11, 0, 0, 0)).toISOString(),
    isAllDay: false,
    provider: 'google',
    color: '#4285F4',
    location: 'Google Meet'
  },
  {
    id: '2',
    title: 'Design Review',
    start: new Date(new Date().setHours(14, 30, 0, 0)).toISOString(),
    end: new Date(new Date().setHours(15, 30, 0, 0)).toISOString(),
    isAllDay: false,
    provider: 'notion',
    color: '#333333',
    description: 'Review the new calendar mocks.'
  },
  {
    id: '3',
    title: 'Doctor Appointment',
    start: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString(),
    end: new Date(new Date(new Date().setDate(new Date().getDate() + 1)).setHours(9, 0, 0, 0)).toISOString(),
    isAllDay: true,
    provider: 'apple',
    color: '#FF3B30'
  }
];

export const getEvents = async (): Promise<CalendarEvent[]> => {
  // Simulate API latency
  await new Promise(resolve => setTimeout(resolve, 500));
  
  const stored = localStorage.getItem('calendar_events');
  if (stored) {
    return JSON.parse(stored);
  }
  return MOCK_EVENTS;
};

export const saveEvent = async (event: CalendarEvent): Promise<CalendarEvent[]> => {
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const current = await getEvents();
  const index = current.findIndex(e => e.id === event.id);
  
  let updated;
  if (index >= 0) {
    updated = [...current];
    updated[index] = event;
  } else {
    updated = [...current, event];
  }
  
  localStorage.setItem('calendar_events', JSON.stringify(updated));
  return updated;
};

export const deleteEvent = async (id: string): Promise<CalendarEvent[]> => {
  const current = await getEvents();
  const updated = current.filter(e => e.id !== id);
  localStorage.setItem('calendar_events', JSON.stringify(updated));
  return updated;
};

export const syncProviders = async (): Promise<void> => {
  // Simulate a sync process with external providers
  await new Promise(resolve => setTimeout(resolve, 2000));
  return;
};
