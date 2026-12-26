import pytest
from pydantic import ValidationError

from app.config.app_config import AppConfig


def make_config(**kwargs):
    return AppConfig(_env_file=None, local_api_token="t" * 40, jwt_secret="j" * 40, **kwargs)


def test_provider_neutral_llm_configuration():
    config = make_config(llm_provider="custom", llm_base_url="https://model.example/v1", llm_api_key="test-key", llm_model="custom-model", llm_fallback_models=["backup-model"])
    assert config.llm_key_configured
    assert config.llm_configured
    assert config.llm_fallback_models == ["backup-model"]


def test_local_provider_can_use_no_api_key():
    config = make_config(llm_provider="local", llm_base_url="http://127.0.0.1:11434/v1", llm_api_key="", llm_api_key_required=False, llm_model="local-model")
    assert config.llm_configured


def test_invalid_provider_url_rejected():
    with pytest.raises(ValidationError):
        make_config(llm_base_url="file:///secret")
