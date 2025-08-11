SHELL := /bin/bash
dev: api
api:
	uvicorn backend.app.main:app --reload --port 8000
train:
	python training/train_unetpp.py
infer:
	python inference/batch_infer.py
