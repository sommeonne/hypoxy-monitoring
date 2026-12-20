# A specialization name of spaces only is refused

Target: api

## Steps

1. As the demo administrator, send POST /api/specializations with the body { "name": "   " } (three spaces).
2. If the answer holds an id, delete that specialization.

## Expected result

The answer is 400 and no specialization is created.
