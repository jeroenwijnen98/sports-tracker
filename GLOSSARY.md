# Sports Tracker

A personal running dashboard: it reads runs recorded by a Polar watch from Stronger,
keeps them locally, and tracks how many kilometres each pair of shoes has done. Only
running counts here — no other sport is stored or shown.

## Language

### Runs

**Exercise**:
One recorded running session, which Stronger calls a recording. The unit everything
else hangs off: it carries the distance, duration, heart rate and the shoe it
was run in.
_Avoid_: activity, workout, session, run (as the name of the record)

**Exercise identity**:
Two exercises are the same exercise when their start times and durations
match to within a few seconds, whatever their ids: the same run arriving from
two sources, such as a Polar sync and an imported export or TCX of it. Start
times are compared as instants (a TCX gives UTC, Polar gives local time plus
its offset), or as local times when neither has an offset to make it an
instant; when one is only an instant and the other only a local time, they are
not the same. Two exercises that both came from Polar sync are the same only
by id, and a phone recording is never the same as another device's recording
of that run: that is an overlap. The copy already here stays as it is; the
other is not stored and counts as a duplicate.
_Avoid_: duplicate (as the name of the rule), match, same run

**Running sport**:
The set of sports that belong in this dashboard: road, trail, treadmill and
ultra running. An exercise in any other sport is not stored at all.
_Avoid_: sport type, discipline

**Overlap**:
The state of an exercise that records the same run a second time, because two
devices were recording at once: the two started within a few minutes of each
other and ran at the same time, their starts compared as exercise identity
compares them. An exercise whose start cannot be compared is never an overlap.
An overlapping exercise stays visible but does not count towards any total.
An overlap ends when its partner is deleted: once no other recording of the run
is left, the exercise counts again.
_Avoid_: duplicate, double, ghost run

**Detail data**:
The per-run trace: its laps, its second-by-second samples and its route. It is
fetched from Stronger once and kept.
_Avoid_: raw data, track data, telemetry

**Lap**:
One segment of an exercise as the watch split it, with its own distance,
duration and heart rate.
_Avoid_: split, interval, segment

**Trackpoint**:
A single sample within an exercise: one moment with a heart rate, a speed and a
cumulative distance.
_Avoid_: datapoint, sample, reading

**Route**:
The GPS line an exercise was run along. Treadmill and indoor runs have none.
_Avoid_: track, path, trace

### Heart rate

**Heart rate sensor**:
Whether a run's heart rate came from a chest strap or from the watch's wrist
sensor. Nothing records this, so it is inferred per exercise and is an
indication rather than a fact.
_Avoid_: HR source, device, strap

**Smoothness**:
How filtered an exercise's heart rate series looks, measured against typical
chest strap runs. Higher means more wrist-like. This is the number to reason
with; the chest-strap/wrist label is only its rounded form.
_Avoid_: confidence, score, texture

### Shoes

**Shoe**:
A pair of running shoes that exercises are assigned to, so its wear can be
followed.
_Avoid_: sneaker, gear, equipment

**Initial km**:
The distance a shoe had already run before it was entered here. Its total is
this plus every exercise assigned to it.
_Avoid_: starting km, offset, baseline

**Default shoe**:
The one shoe that newly synced exercises are assigned to. Exactly one shoe is
the default.
_Avoid_: primary shoe, active shoe, current shoe

### Getting data in

**Sync**:
Reading the recordings Stronger holds and adding the new ones as exercises.
Everything already here is kept. Only Stronger asks Polar.
_Avoid_: import, refresh, fetch, pull

## A note on language

Every word the user sees is Dutch. The terms above are the names used in code
and in conversation, not the words on screen.
