"""Section ordinates for the return behind the near pair of equipment trays."""

from __future__ import annotations

from collections.abc import Sequence
from math import sqrt

# In the saved cladding, 0-16 form the flank, 17-26 the folded return and
# 27-28 the back. Keep the original pressure seat at 28 and the inboard duct.
WIDTH = 29
TOP = 38.6
FULL = 25.45
SIDE = 16
REACH = (669.5, 664.4)
ORDER = ("Upper Port", "Upper Starboard", "Lower Port", "Lower Starboard")
# One pair per shoulder web, in axis order. These fields bind the measured
# source and pilot, independent of decals and platform-specific normal decoding.
SIGNATURES = (
    (
        "8c34ed1cbe9a616845ecc0749faa1a4670d3b163f704db4455804bbc280e4128",
        "11109f8730a711852dbd885cf06d243613aa13f8095d6710dbcd4175e32928b0",
    ),
    (
        "e187e9d438c58cfaaf92ffacf40a29c749b30f883a9f185d5abe0c46cbb23d50",
        "fe1971db15e0d753a44e7e00000b7f51fa1ce6b5e3d6c310800aee18b4eba0c7",
    ),
    (
        "8a8cb14332aba228bf0bb7823cbf9763b64a98a31815df661039771eebc2ac08",
        "e8a502003a0d2f7bd9eedc2755ba112977a81bb4161cfd5065cae3e6f5d2fd3b",
    ),
    (
        "703840027244634b407a387ead5955232cbc226ef40675363638b3cf9e2143b4",
        "d6fdc5fe78ee631035a85a5473619015cce707cebff117dc327157a59257bcb7",
    ),
    (
        "764eea37826f335b98ee41d29615b0c9618f28dc3da3460dd6d131329941b65c",
        "ed91f238ea6cee25ee1062415ca9287a8487a8184157b8f76cbf8611e902e725",
    ),
    (
        "e9aa8faf65936bb6ad971a55364ccd46bd8167f2e610dd6213719243f77573df",
        "d18d09168c48149c165968c1e429f16e94b87c5ca021fcaa109f4b2049b2d456",
    ),
    (
        "ad8747710725f83580e5c956d126c05386a85bedd3f84bdaf85952346f5afedf",
        "28ec896f3f46ca06f707066d49608a42d83dd511b8eb5b282600426579550b22",
    ),
    (
        "cc31bb91ff014b544bce822b55679b1a133b7fa7c1ab9e759f4b4f568745b4cd",
        "814b2d049833ee48c9d5eb4f8d10a30920b8a1f995c9fb8376173f61d39201e3",
    ),
    (
        "f33a43bd91e4ea2cd9a3a38479263fc162192c2947300bf66e77f8ec6596ae13",
        "cd39e9280fb56922e28fb43967d363011639e64bb90c220adde03dda9cb0db9e",
    ),
    (
        "0909e6b38a66cf21935e21dcd3dde4ed61b709d57657c2632d4aa333fc0f6b7c",
        "c5f85d9366c4ed062422ca397e9ac807de68f187c6f6352a657a3f9edc658668",
    ),
    (
        "c756dac731c3a017139a7f99cd3eee910b753348ff68d5c8be6271bc31b30e41",
        "5aeaf3b062302840ac19be9fbf36d1356a776571dd1a19f30dcc53360f6108b1",
    ),
    (
        "749dd9e958aa86764743a300b1afa37c7526e8a921ba9b3ab95835d5c3846e85",
        "0a5c18e14c2afd2dd25fc3aac92d627c513c9700c0ff6396b020cadd8e03b5d6",
    ),
)


def taper(height: float) -> float:
    """Use a level seat through the rim, then meet the undisturbed outer cap."""
    t = min(1.0, max(0.0, (height - FULL) / (TOP - FULL)))
    return 1.0 - t * t * (3.0 - 2.0 * t)


def travel(row: Sequence[Sequence[float]]) -> tuple[float, ...]:
    """Return the inward shift at each station along one measured section."""
    if len(row) != WIDTH or any(abs(p[2] - row[0][2]) > 0.001 for p in row):
        raise ValueError("Incomplete or skewed pylon section")
    z = row[0][2]
    upper = z > 0
    radius = REACH[0 if upper else 1]
    weight = taper(abs(z))

    def excess(column: int) -> float:
        x, y, _ = row[column]
        return weight * max(0.0, x - sqrt(radius * radius - y * y))

    # A constant shift across each folded strip preserves its groove depth.
    # The underside continues through the rear fold. A partial-width shift
    # leaves a false seat where the rolled cuff emerges above the tray.
    stop = 20 if upper else 28
    lip = excess(SIDE)
    flank = tuple(lip * (i / SIDE) ** 1.5 for i in range(SIDE + 1))
    return flank + (excess(SIDE + 1),) * (stop - SIDE - 1) + (0.0,) * (WIDTH - stop)


def check_web(signature: str, arm: int, side: str, *, fitted: bool) -> None:
    if arm not in (1, 2, 3) or side not in ORDER:
        raise ValueError("Unknown shoulder")
    expected = SIGNATURES[4 * (arm - 1) + ORDER.index(side)][int(fitted)]
    if signature != expected:
        raise ValueError(f"Unexpected coordinates for pylon {arm} {side}: {signature}")
