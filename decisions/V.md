# V — Voice note storage and playback

The upload stores audio by SHA-256 and extension. The playback request resolves a voice message within its order before reading the file. It supports byte ranges so phone browsers can load metadata and seek. Sample clips come from the fixture manifest through the same route, and the chooser posts them through the recording upload flow.

To remove this feature, remove the voice controls, playback branch and route. Existing text replies use the same handler independently.
