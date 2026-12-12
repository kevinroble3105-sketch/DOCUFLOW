import { COURSE_GROUPS, COURSES } from '../constants/courses';

/** Dropdown of courses. Keeps a student's existing course visible even if it isn't in the list. */
export default function CourseSelect({ value, onChange, ...rest }) {
  const custom = value && !COURSES.includes(value);
  return (
    <select value={value} onChange={onChange} {...rest}>
      <option value="">Select course…</option>
      {custom && <option value={value}>{value}</option>}
      {COURSE_GROUPS.map((g) => (
        <optgroup key={g.group} label={g.group}>
          {g.items.map((c) => <option key={c} value={c}>{c}</option>)}
        </optgroup>
      ))}
    </select>
  );
}