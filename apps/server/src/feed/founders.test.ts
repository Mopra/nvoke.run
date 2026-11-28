import { describe, expect, it } from 'vitest';
import { foundersFromPost } from './founders.js';

const names = (text: string, exclude: string[] = []) =>
  foundersFromPost(text, exclude).map((p) => [p.firstName, p.lastName].filter(Boolean).join(' '));

describe('foundersFromPost', () => {
  it('reads a Launch HN team intro', () => {
    expect(
      foundersFromPost('Launch HN: Shor (YC F26): Quantum compilers\nHey HN, we\'re Harshith, Param, and Vishnu from Shor (https://shor.dev).', ['Shor']),
    ).toEqual([
      { firstName: 'Harshith', title: 'Founder' },
      { firstName: 'Param', title: 'Founder' },
      { firstName: 'Vishnu', title: 'Founder' },
    ]);
  });

  it('reads one founder with a full name', () => {
    expect(foundersFromPost("Hi HN, I'm Jane Doe, and I built Widgetly.", ['Widgetly'])).toEqual([
      { firstName: 'Jane', lastName: 'Doe', title: 'Founder' },
    ]);
    expect(names('Hi HN, I’m John, a solo dev.')).toEqual(['John']);
    expect(names('Hello HN! I am Priya and this is my side project.')).toEqual(['Priya']);
    expect(names('My name is Lars Ulrich and I make drums.')).toEqual(['Lars Ulrich']);
  });

  it('reads pairs', () => {
    expect(names('Hey HN! We are Ana and Ben, and we built Acme.', ['Acme'])).toEqual(['Ana', 'Ben']);
    expect(names('Hi HN, my co-founder Sam and I built this over a weekend.')).toEqual(['Sam']);
    expect(names("Sarah and I've been working on this for a year.")).toEqual(['Sarah']);
    expect(names('Built by co-founders Mia Chen and Tom Berg.')).toEqual(['Mia Chen', 'Tom Berg']);
    expect(names('Acme was founded by Ola & Kari in 2025.', ['Acme'])).toEqual(['Ola', 'Kari']);
  });

  it('keeps one person named twice, with the fuller name', () => {
    expect(names("Hi HN, I'm Jane. Jane Doe and I started this.")).toEqual(['Jane Doe']);
    expect(names("I'm Jane. We're Jane and Ola.")).toEqual(['Jane', 'Ola']);
  });

  it('strips HTML left in the text', () => {
    expect(names('<p>Hey HN, we&#x27;re <i>Ana</i> and <b>Ben</b> from Acme.', ['Acme'])).toEqual(['Ana', 'Ben']);
  });

  it('drops words that are no names', () => {
    expect(names("Hey HN, we're YC W24 company Acme.", ['Acme'])).toEqual([]);
    expect(names("We're Acme, a tool for teams.", ['Acme'])).toEqual([]);
    expect(names("I'm Excited to share this.")).toEqual([]);
    expect(names("I'm Jane Founder of Acme.", ['Acme'])).toEqual(['Jane']);
    expect(names('Today Jane and I shipped it.')).toEqual(['Jane']);
    expect(names("We're Stanford dropouts.")).toEqual([]);
    expect(names("I'm March, the month.")).toEqual([]);
  });

  it('finds nothing in posts that name nobody', () => {
    expect(foundersFromPost('Show HN: Foo, a tool for X')).toEqual([]);
    expect(foundersFromPost('Show HN: Widgetly: widgets for teams\nWe built this because spreadsheets hurt.')).toEqual([]);
    expect(foundersFromPost("I'm a dad and we are building in public.")).toEqual([]);
    expect(foundersFromPost(null)).toEqual([]);
    expect(foundersFromPost('')).toEqual([]);
  });

  it('stops at four people', () => {
    expect(names("We're Ana, Ben, Cy, Dag, and Eve.")).toEqual(['Ana', 'Ben', 'Cy', 'Dag']);
  });

  it('never takes a relation for a name', () => {
    expect(names('My wife and I built this over the summer.')).toEqual([]);
  });
});
