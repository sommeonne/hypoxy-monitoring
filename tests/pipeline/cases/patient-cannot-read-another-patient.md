# A patient cannot read the record of another patient

Target: api

## Steps

1. As the demo doctor, send GET /api/patients/{id} with the id of the second demo patient. The answer is 200: the record exists.
2. As the demo patient (the first demo patient), send the same request.

## Expected result

The answer to the patient is 404 with the message "Patient not found", the same as for a record that does not exist.
