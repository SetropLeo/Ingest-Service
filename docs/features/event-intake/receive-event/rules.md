# Business rules — Receive an event

| ID | Rule |
|---|---|
| RECEIVE-R01 | An event has exactly four fields: patient identifier, type, data and the moment it happened. All are required and any other field is refused. |
| RECEIVE-R02 | The patient identifier and the type are non-empty text. |
| RECEIVE-R03 | The data is a set of named values. An empty set is accepted; a list or an empty value (null) is not. |
| RECEIVE-R04 | The moment is a date and time with a time zone, and the date must exist. |
| RECEIVE-R05 | Invalid input is refused, never corrected. The exceptions to "stored as sent" are: the moment is kept to the millisecond, very large numbers in the data are rounded, and two reserved field names in the data (`__proto__` and `constructor`) are removed. |
| RECEIVE-R06 | An event is accepted only after the storage confirms it is durably written. |
| RECEIVE-R07 | Two sends are the same event when patient, type, moment and data are the same. The order of named values in the data, and the way the same moment is written, do not matter. The order of a list in the data does, and so do digits of the moment below the millisecond. |
| RECEIVE-R08 | A repeated event is stored once. It gets the same acceptance answer and identifier, raises the count of repeats and changes nothing else, whatever the progress of the first one. The count has no screen or route to read it from. |
| RECEIVE-R09 | The acceptance answer says nothing about the processing, which starts later. |
| RECEIVE-R10 | Patient data is not echoed back in a refusal nor written to the logs. The exception: a request that is not readable as structured data may have a fragment of it quoted in the answer. |
| RECEIVE-R11 | Each request body is limited to 100 kB. |

## Messages

| Situation | Message |
|---|---|
| Event accepted, new or repeated | Answer `202` with `{"id":"<identifier>"}` |
| Patient identifier or type empty or missing | `400`, for example `patientId should not be empty`, `type must be a string` |
| Data is not a set of named values | `400`, `data must be an object` |
| Moment without time zone or with a date that does not exist | `400`, `ts must be RFC 3339 date` or `ts must be a valid ISO 8601 date string` |
| Unknown field | `400`, `property <name> should not exist` |
| Request over 100 kB | `413`, the standard answer of the web server |
| Event could not be stored | `503`, `Event could not be stored` |

## Related documents

- [Feature README](./README.md)
- [Flow](./diagrams/flow.md)
