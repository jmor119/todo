(function (root) {
  'use strict';
  function events(raw) {
    const text = raw.replace(/\r?\n[ \t]/g, '').replace(/\r/g, '');
    const check = (ok, what) => {
      if (!ok) throw Error(what);
    };
    check(text.includes('BEGIN:VCALENDAR'), 'Choose an iCalendar file.');
    const blocks = [...text.matchAll(/^BEGIN:VEVENT\n([\s\S]*?)^END:VEVENT$/gm)];
    check(blocks.length > 0 && blocks.length <= 500, 'Choose a calendar containing 1 to 500 timed events.');
    return blocks.map(([, block]) => {
      check(
        !/^(RRULE|RDATE|RECURRENCE-ID|EXDATE|DTSTART;|DTEND;|STATUS:CANCELLED)/m.test(block),
        'Recurring, cancelled, all-day or named-zone entries require a separate export. Use one-off UTC or local events.',
      );
      const get = (k) =>
        block
          .split('\n')
          .find((x) => x.startsWith(k + ':'))
          ?.slice(k.length + 1);
      function parseTime(raw) {
        const m = raw?.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(Z?)$/);
        check(m, 'Each event needs a timed start and end.');
        const date = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + m[7]);
        check(Number.isFinite(+date), 'Invalid calendar date.');
        return date;
      }
      const external = get('UID'),
        start = parseTime(get('DTSTART')),
        end = parseTime(get('DTEND'));
      const minutes = (end - start) / 60000;
      check(
        external && Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440,
        'Each event requires a UID and a duration between 1 minute and 24 hours.',
      );
      return {
        external,
        title: (get('SUMMARY') || 'Busy').replace(/\\([,;])/g, '$1'),
        date: root.Loops.day(start),
        time: start.toTimeString().slice(0, 5),
        minutes,
      };
    });
  }
  function markdown(raw, data) {
    const normal = (title) => title.trim().replace(/\s+/g, ' ').toLowerCase();
    const seen = new Set(data.items.flatMap((i) => [normal(i.input), normal(i.title)]));
    const tasks = [];
    let fence = '',
      skipped = 0;
    for (const line of raw.split(/\r?\n/)) {
      const mark = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
      if (mark) {
        if (!fence) fence = mark;
        else if (mark.startsWith(fence)) fence = '';
        continue;
      }
      if (fence) continue;
      const title = line.match(/^\s*(?:[-*+]|\d+[.)])\s+\[ \]\s+(.+)$/)?.[1]?.trim();
      if (!title) continue;
      if (title.length > 300 || seen.has(normal(title))) {
        skipped++;
        continue;
      }
      tasks.push(title);
      seen.add(normal(title));
      if (tasks.length > 500) throw Error('Choose a smaller checklist with up to 500 open tasks.');
    }
    return { tasks, skipped };
  }
  root.Imports = { events, markdown };
})(globalThis);
