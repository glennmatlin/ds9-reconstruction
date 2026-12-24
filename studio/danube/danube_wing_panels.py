"""Service bay identifiers and the retained paired equipment well."""

from __future__ import annotations

from danube_folds import Form, pad

SEAMS = "Danube folds / Fore service fields"
ENDS = "Danube folds / Ribbed elbow seats"
FLUTES = "Danube folds / Elbow flutes"
SILL = "Danube folds / Lower course"
SLOTS = "Danube folds / Lower flutes"
PLATE = 1


def well() -> Form:
    form = Form()
    for side in (-1, 1):
        pad(form, side, (2.927, 4.888), (2.593, 4.323), -0.017, 0.026, PLATE)
    return form
